"""Pranele branding before the Kumbashi launch: booking pages on the old
default green accent turn Pranele blue, and Frappe's welcome and password
emails say Pranele with no "Sent via ERPNext" line. Only values still on
their defaults change. See kamra.pranele_brand."""

from kamra.pranele_brand import apply_brand_settings, move_default_accent_to_blue


def execute():
	move_default_accent_to_blue()
	apply_brand_settings()
