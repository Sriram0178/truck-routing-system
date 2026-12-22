
from django.urls import path
from . import views

urlpatterns = [
    path(
        "health/",
        views.health_check,
        name="health-check"
    ),

    path(
        "routes/",
        views.generate_routes,
        name="generate-routes"
    ),

    path(
        "trips/analyze/",
        views.analyze_trip,
        name="analyze-trip"
    ),
]
