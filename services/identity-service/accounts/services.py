from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Agency, Payment, Plan, Subscription, User

SUBSCRIPTION_DAYS = 30


class SimulatedProvider:
    """Fournisseur de paiement fictif: aucun appel externe, aucune donnée de carte.
    
    Un vrai fournisseur (CIB/Edahabia via passerelle) remplacerait seulement cette classe."""

    name = "simulated"

    def charge(self, payment, outcome):
        return outcome == "success"


def current_subscription(agency):
    """Abonnement en cours (non expiré), sinon None."""
    subscription = Subscription.objects.filter(agency=agency).select_related("plan").first()
    if subscription and subscription.ends_at > timezone.now():
        return subscription
    return None


def current_plan(agency):
    """Forfait en vigueur : celui de l'abonnement, sinon Starter par défaut."""
    subscription = current_subscription(agency)
    if subscription:
        return subscription.plan
    return Plan.objects.filter(code="starter").first()


def active_agents_count(agency):
    return User.objects.filter(agency=agency, is_active=True).count()


def agent_limit_reached(agency):
    plan = current_plan(agency)
    return plan is not None and active_agents_count(agency) >= plan.max_agents


def can_switch_to(agency, plan):
    """Le nouveau forfait doit accepter le nombre actuel d'employés actifs."""
    return active_agents_count(agency) <= plan.max_agents


def start_payment(agency, plan):
    if agency.status != Agency.Status.ACTIVE:
        raise ValidationError("Seule une agence active peut payer un forfait.")
    if not can_switch_to(agency, plan):
        raise ValidationError(
            "Ce forfait autorise moins d'agents que vous n'en avez d'actifs."
        )
    return Payment.objects.create(
        agency=agency, plan=plan, amount=plan.price, provider=SimulatedProvider.name
    )



@transaction.atomic
def settle_payment(payment, outcome):
    """Termine un paiement en attente : 'success' active le forfait, sinon échec."""
    payment = (
        Payment.objects.select_for_update()
        .select_related("agency", "plan")
        .get(pk=payment.pk)
    )
    if payment.status != Payment.Status.PENDING:
        raise ValidationError("Ce paiement a déjà été traité.")
    if payment.agency.status != Agency.Status.ACTIVE:
        raise ValidationError("Seule ne agence active peut payer un forfait.")

    if SimulatedProvider().charge(payment, outcome):
        if not can_switch_to(payment.agency, payment.plan):
            raise ValidationError(
                "Ce forfait autorise moins d'agents que vous n'en avez d'actifs."
            )
        now = timezone.now()
        payment.status = Payment.Status.PAID
        payment.paid_at = now
        payment.invoice_number = f"FAC-{now:%Y%m%d}-{str(payment.id)[:8].upper()}"
        Subscription.objects.update_or_create(
            agency=payment.agency,
            defaults={
                "plan": payment.plan,
                "started_at": now,
                "ends_at": now + timedelta(days=SUBSCRIPTION_DAYS),
            },
        )
    else:
        payment.status = Payment.Status.FAILED
    payment.save()
    return payment

