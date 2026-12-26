from services.startup_checks import problems

GOOD = {"SECRET_KEY": "k" * 48, "SUPER_ADMIN_PASSWORD": "Long@Password1", "APP_URL": "https://app.example.com"}


def test_good_settings_pass():
    assert problems(GOOD) == []


def test_unsafe_settings_are_refused():
    assert len(problems({"SECRET_KEY": "change-me", "SUPER_ADMIN_PASSWORD": "Root@123",
                         "APP_URL": "http://x", "SEED_DEMO_USERS": "true"})) == 4
