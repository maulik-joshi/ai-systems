def test_dashboard_seed_and_persistence(client):
    response = client.get("/api/dashboard")
    assert response.status_code == 200
    body = response.json()
    assert body["summary"]["open_gross_cents"] == 230000000
    assert body["summary"]["open_expected_cents"] == 78000000


def test_seed_counts(client):
    pipeline = client.get("/api/pipeline").json()
    assert pipeline["open_gross_cents"] == 230000000
    assert (
        sum(
            pipeline["stages"][stage]["count"]
            for stage in ("New", "Qualified", "Proposal", "Negotiation")
        )
        == 8
    )
    assert pipeline["stages"]["Won"]["count"] == 18
    assert pipeline["lost_gross_cents"] == 30000000
