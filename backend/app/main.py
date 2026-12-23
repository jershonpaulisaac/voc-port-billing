
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import (
    auth,
    bills,
    workflow_units,
    departments,
    dashboard,
    vendors,
    staff,
    transitions,
    reports,
    notifications,
    attachments,
)


app = FastAPI(
    title="VOC Port E-Billing System",
    description="Invoice Tracking and Management API for VOC Port Authority",
    version="1.0.0",
)


import os

# Frontend communication settings
frontend_origins = os.getenv(
    "FRONTEND_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in frontend_origins.split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(auth.router)
app.include_router(bills.router)
app.include_router(workflow_units.router)
app.include_router(departments.router)
app.include_router(dashboard.router)
app.include_router(vendors.router)
app.include_router(staff.router)
app.include_router(transitions.router)
app.include_router(reports.router)
app.include_router(notifications.router)
app.include_router(attachments.router)


@app.get("/")
def root():
    return {
        "message": "VOC Port E-Billing Backend is running",
        "status": "success",
    }


@app.get("/health")
def health_check():
    return {
        "application": "VOC Port E-Billing System",
        "status": "healthy",
    }
