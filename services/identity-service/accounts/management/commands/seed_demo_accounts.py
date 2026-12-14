"""Crée les trois comptes de démonstration locaux (admin, manager, agent).

Les mots de passe ne sont jamais écrits dans le code : ils proviennent des
variables d'environnement ``DEMO_ADMIN_PASSWORD``, ``DEMO_MANAGER_PASSWORD``
et ``DEMO_AGENT_PASSWORD``, ou d'une saisie interactive. La commande est
idempotente : la relancer ne crée pas de doublon.
"""

from __future__ import annotations

import getpass
import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import Agency, User


DEFAULT_AGENCY_NAME = "Agence Démo IMMO ONE DZ"

DEMO_ACCOUNTS = (
    {
        "role": User.Role.ADMIN,
        "email": "admin@demo.dz",
        "first_name": "Amina",
        "last_name": "Benali",
        "env": "DEMO_ADMIN_PASSWORD",
    },
    {
        "role": User.Role.MANAGER,
        "email": "manager@demo.dz",
        "first_name": "Karim",
        "last_name": "Haddad",
        "env": "DEMO_MANAGER_PASSWORD",
    },
    {
        "role": User.Role.AGENT,
        "email": "agent@demo.dz",
        "first_name": "Sara",
        "last_name": "Mansouri",
        "env": "DEMO_AGENT_PASSWORD",
    },
)


class Command(BaseCommand):
    help = (
        "Crée (ou met à jour) une agence de démonstration active et ses "
        "trois comptes admin, manager et agent. Les mots de passe sont lus "
        "dans DEMO_*_PASSWORD ou demandés interactivement. Ne crée pas de "
        "doublon si la commande est relancée."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--agency-name",
            default=DEFAULT_AGENCY_NAME,
            help="Nom de l'agence de démonstration.",
        )
        parser.add_argument(
            "--non-interactive",
            action="store_true",
            help=(
                "Échoue si un mot de passe manque au lieu de le demander. "
                "Utile pour les scripts et les tests."
            ),
        )
        parser.add_argument(
            "--reset-passwords",
            action="store_true",
            help=(
                "Réinitialise aussi le mot de passe des comptes existants. "
                "Sans cette option, un compte existant conserve son mot de passe."
            ),
        )

    def handle(self, *args, **options):
        agency_name = options["agency_name"].strip()
        if not agency_name:
            raise CommandError("Le nom de l'agence ne peut pas être vide.")

        with transaction.atomic():
            agency, agency_created = Agency.objects.get_or_create(
                name=agency_name,
                defaults={
                    "status": Agency.Status.ACTIVE,
                    "email": "contact@demo.dz",
                },
            )

            # Une agence non active empêche la connexion (voir LoginSerializer).
            if agency.status != Agency.Status.ACTIVE:
                agency.status = Agency.Status.ACTIVE
                agency.save(update_fields=["status"])
                self.stdout.write(
                    self.style.WARNING(
                        f"Agence « {agency.name} » réactivée pour la démonstration."
                    )
                )

            if agency_created:
                self.stdout.write(
                    self.style.SUCCESS(f"Agence créée : {agency.name}")
                )
            else:
                self.stdout.write(f"Agence existante : {agency.name}")

            for spec in DEMO_ACCOUNTS:
                self._ensure_account(
                    agency=agency,
                    spec=spec,
                    non_interactive=options["non_interactive"],
                    reset_passwords=options["reset_passwords"],
                )

        self.stdout.write(
            self.style.SUCCESS(
                "Comptes de démonstration prêts. Identifiants : "
                + ", ".join(spec["email"] for spec in DEMO_ACCOUNTS)
            )
        )

    def _ensure_account(self, *, agency, spec, non_interactive, reset_passwords):
        username = spec["email"]
        user = User.objects.filter(username=username).first()
        created = user is None

        if created:
            user = User(
                username=username,
                email=spec["email"],
                role=spec["role"],
                agency=agency,
                first_name=spec["first_name"],
                last_name=spec["last_name"],
                is_active=True,
            )
        else:
            # On réaligne le compte de démonstration sans toucher au mot de passe.
            user.email = spec["email"]
            user.role = spec["role"]
            user.agency = agency
            user.is_active = True

        if created or reset_passwords:
            password = self._resolve_password(spec, non_interactive)
            self._validate_password(password, user)
            user.set_password(password)

        user.save()

        label = "créé" if created else "mis à jour"
        self.stdout.write(f"  {label:12} {spec['email']} ({spec['role']})")

    def _resolve_password(self, spec, non_interactive):
        env_value = os.environ.get(spec["env"])
        if env_value:
            return env_value

        if non_interactive:
            raise CommandError(
                f"Variable {spec['env']} manquante (mode non interactif)."
            )

        self.stdout.write(f"Mot de passe pour {spec['email']} :")
        first = getpass.getpass("  Mot de passe : ")
        second = getpass.getpass("  Confirmation : ")
        if first != second:
            raise CommandError("Les deux saisies ne correspondent pas.")
        if not first:
            raise CommandError("Le mot de passe ne peut pas être vide.")
        return first

    def _validate_password(self, password, user):
        try:
            validate_password(password, user=user)
        except DjangoValidationError as exc:
            raise CommandError(
                "Mot de passe refusé : " + " ".join(exc.messages)
            )
