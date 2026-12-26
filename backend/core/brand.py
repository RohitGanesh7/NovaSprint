"""The product's name in emails, payments and pull requests."""
import os

BRAND = os.getenv("BRAND_NAME") or "Novasprint"
