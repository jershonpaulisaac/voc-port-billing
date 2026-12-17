
from fastapi import FastAPI

app = FastAPI(
    title="VOC Port E-Billing System",
    description="Invoice Tracking and Management API for VOC Port Authority",
    version="1.0.0"
)


@app.get("/")
def root():
    return {
        "message": "VOC Port E-Billing Backend is running",
        "status": "success"
    }


@app.get("/health")
def health_check():
    return {
        "application": "VOC Port E-Billing System",
        "status": "healthy"
    }
