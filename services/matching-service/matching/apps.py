from django.apps import AppConfig


class MatchingConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'matching'

    def ready(self):
        # Register the Bearer JWT security scheme with drf-spectacular.
        import shared.spectacular  # noqa: F401