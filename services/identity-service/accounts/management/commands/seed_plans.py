from django.core.management.base import BaseCommand

from accounts.models import Plan

PLANS = [
    {"code": "starter", "name": "Starter", "price": 5000, "max_agents": 5, "max_properties": 500},
    {"code": "pro", "name": "Pro", "price": 15000, "max_agents": 20, "max_properties": 5000},
    {"code": "enterprise", "name": "Enterprise", "price": 40000, "max_agents": 100, "max_properties": 10000}
]


class Command(BaseCommand):
    help = "Crée ou met à jour les forfaits Starter, Pro et Enterprise."

    def handle(self, *args, **options):
        for data in PLANS:
            plan, created = Plan.objects.update_or_create(
                code=data["code"], defaults=data
            )
            self.stdout.write(f"{'Créé' if created else 'Mis à jour'} : {plan.name}")


