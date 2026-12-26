"""The few GitHub REST calls the coding agent needs. It never merges and never writes to the base branch."""
import base64

import httpx

API = "https://api.github.com"


class GitHubError(Exception):
    """A message that is safe to show to the user."""


class Repo:
    def __init__(self, name: str, token: str):
        self.name, self.token = name, token

    def _call(self, method: str, url: str, **kwargs):
        headers = {"Authorization": f"Bearer {self.token}", "Accept": "application/vnd.github+json",
                   "X-GitHub-Api-Version": "2022-11-28"}
        try:
            response = httpx.request(method, f"{API}{url}", headers=headers, timeout=30, **kwargs)
        except httpx.HTTPError:
            raise GitHubError("Could not reach GitHub")
        if response.status_code == 401:
            raise GitHubError("GitHub rejected the token")
        if response.status_code == 403:
            raise GitHubError("The GitHub token is not allowed to do this")
        if response.status_code == 404:
            raise GitHubError("GitHub could not find that. Check the repository name and the token's access.")
        if response.status_code >= 300:
            raise GitHubError(f"GitHub answered {response.status_code}")
        return response.json()

    def info(self) -> dict:
        return self._call("GET", f"/repos/{self.name}")

    def snapshot(self, branch: str):
        """The branch's current commit, its tree and every file in it."""
        commit = self._call("GET", f"/repos/{self.name}/git/ref/heads/{branch}")["object"]["sha"]
        tree = self._call("GET", f"/repos/{self.name}/git/commits/{commit}")["tree"]["sha"]
        listing = self._call("GET", f"/repos/{self.name}/git/trees/{tree}", params={"recursive": "1"})
        files = {item["path"]: item for item in listing["tree"] if item["type"] == "blob"}
        return commit, tree, files

    def read(self, sha: str) -> str:
        blob = self._call("GET", f"/repos/{self.name}/git/blobs/{sha}")
        try:
            return base64.b64decode(blob["content"]).decode("utf-8")
        except UnicodeDecodeError:
            raise GitHubError("That is not a text file")

    def search(self, query: str) -> list:
        found = self._call("GET", "/search/code", params={"q": f"{query} repo:{self.name}", "per_page": 20})
        return [item["path"] for item in found.get("items", [])]

    def open_pull_request(self, base, commit, tree, changes, branch, title, body) -> str:
        """`changes` maps a path to (file mode, new content). Returns the pull request's address."""
        entries = [{"path": path, "mode": mode, "type": "blob", "content": content}
                   for path, (mode, content) in changes.items()]
        new_tree = self._call("POST", f"/repos/{self.name}/git/trees", json={"base_tree": tree, "tree": entries})
        new_commit = self._call("POST", f"/repos/{self.name}/git/commits",
                                json={"message": title, "tree": new_tree["sha"], "parents": [commit]})
        self._call("POST", f"/repos/{self.name}/git/refs",
                   json={"ref": f"refs/heads/{branch}", "sha": new_commit["sha"]})
        pull = {"title": title, "head": branch, "base": base, "body": body, "draft": True}
        try:
            return self._call("POST", f"/repos/{self.name}/pulls", json=pull)["html_url"]
        except GitHubError:  # some plans do not allow draft pull requests
            return self._call("POST", f"/repos/{self.name}/pulls", json={**pull, "draft": False})["html_url"]
