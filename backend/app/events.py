"""Tiny in-memory change counter. Routes call bump(); the SSE stream watches it."""
version = 0


def bump() -> None:
    global version
    version += 1
