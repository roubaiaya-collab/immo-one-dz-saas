
import requests
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Inscrit ce service dans Consul, avec son contrôle de santé /health."

    def add_arguments(self, parser):
        parser.add_argument(
            "--deregister", action="store_true", help="Retire le service de Consul."
        )

    def handle(self, *args, **options):
        name = settings.SERVICE_NAME
        address = settings.SERVICE_ADDRESS
        port = settings.SERVICE_PORT
        # Deux instances sur deux serveurs auront deux identifiants différents.
        service_id = f"{name}-{address}-{port}"
        base = settings.CONSUL_URL
        try:
            if options["deregister"]:
                response = requests.put(
                    f"{base}/v1/agent/service/deregister/{service_id}", timeout=3
                )
            else:
                payload = {
                    "ID": service_id,
                    "Name": name,
                    "Address": address,
                    "Port": port,
                    "Tags": ["immo", "api"],
                    "Check": {
                        "HTTP": f"http://{address}:{port}/health",
                        "Interval": "10s",
                        "Timeout": "3s",
                        "DeregisterCriticalServiceAfter": "1m",
                    },
                }
                response = requests.put(
                    f"{base}/v1/agent/service/register", json=payload, timeout=3
                )
            response.raise_for_status()
        except requests.RequestException as exc:
            raise CommandError(f"Consul injoignable ou demande refusée : {exc}")
        action = "retiré de" if options["deregister"] else "inscrit dans"
        self.stdout.write(f"{service_id} {action} Consul ({base}).")

