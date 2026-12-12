from django.urls import path

from matching import views


app_name = "matching"

urlpatterns = [
    path(
        "dashboard/",
        views.DashboardView.as_view(),
        name="dashboard",
    ),
    path(
        "matching/run/",
        views.MatchingRunView.as_view(),
        name="matching-run",
    ),
    path(
        "recommendations/",
        views.RecommendationListView.as_view(),
        name="recommendation-list",
    ),
    path(
        "recommendations/<uuid:recommendation_id>/",
        views.RecommendationDetailView.as_view(),
        name="recommendation-detail",
    ),
    path(
        "recommendations/<uuid:recommendation_id>/history/",
        views.RecommendationHistoryView.as_view(),
        name="recommendation-history",
    ),
    path(
        "recommendations/<uuid:recommendation_id>/commercial-status/",
        views.CommercialStatusView.as_view(),
        name="recommendation-commercial-status",
    ),
    path(
        "recommendations/<uuid:recommendation_id>/convert/",
        views.RecommendationConvertView.as_view(),
        name="recommendation-convert",
    ),
    path(
        "recommendations/<uuid:recommendation_id>/reject/",
        views.RecommendationRejectView.as_view(),
        name="recommendation-reject",
    ),
    path(
        "exclusions/<uuid:exclusion_id>/cancel/",
        views.ExclusionCancelView.as_view(),
        name="exclusion-cancel",
    ),
    path(
        "rejection-reasons/",
        views.RejectionReasonListView.as_view(),
        name="rejection-reason-list",
    ),
]
