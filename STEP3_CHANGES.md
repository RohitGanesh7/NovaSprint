# Step 3: triage agent and AI settings

This folder is steps 1, 2 and 3. Your original `OptimaZira` folder was not modified.

## New

- **Triage agent.** When a task or bug is created, the model suggests labels and links. Nothing changes until someone presses **Accept all**; **Dismiss** drops the suggestions. Older tickets have a "Suggest labels and links" button.
- **AI settings** page for the Super Admin: Off, Ollama, Claude, or another OpenAI-style server, with a **Test connection** button. API keys are stored encrypted and never shown again.

## Turn it on

Sign in as Super Admin, open **AI settings**, choose Ollama, enter the address and model (`qwen3:8b`), press **Test connection**, then **Save**.

Or set these in `backend/.env`:

    OLLAMA_BASE_URL=http://<your Ollama server>:11434
    OLLAMA_MODEL=qwen3:8b

The computer running the backend must be able to reach the Ollama server. A private address such as 192.168.x.x only works from the same network.

## Good to know

- Only the Super Admin can change the settings, because the server connects to whatever address is entered. One setting applies to all companies.
- With Claude or an outside server, ticket titles and descriptions are sent to that service.
- The older PDF requirements analysis is unchanged and still uses its own OptGPT settings.
- Install the updated `backend/requirements.txt` (adds the Anthropic library). Two new tables are added automatically.

## Checked

Tests pass and the app builds. The agent was tried against a stand-in that imitates Ollama, **not against your qwen3:8b**, and not against the real Claude service. Suggestion quality is therefore untested.
