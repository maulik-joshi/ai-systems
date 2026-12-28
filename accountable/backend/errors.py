from fastapi import HTTPException


def not_found(resource="Record"):
    raise HTTPException(status_code=404, detail=f"{resource} not found")


def validation(message):
    raise HTTPException(status_code=422, detail=message)


def conflict(message):
    raise HTTPException(status_code=409, detail=message)
