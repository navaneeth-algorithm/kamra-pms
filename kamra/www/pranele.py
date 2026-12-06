# The staff app, booking page and self check-in are served here, at /pranele.
# The shell is built by kamra/www/kamra.py; /kamra itself now redirects to
# /pranele (see website_redirects in hooks.py) and that page stays only for
# sites whose Website Settings home page is still "kamra".
from kamra.www.kamra import get_context, no_cache  # noqa: F401
