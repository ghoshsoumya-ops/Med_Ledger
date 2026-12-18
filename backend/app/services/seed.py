"""Synthetic demonstration data seeder for MedLedger (West Bengal Continuity of Care scenario).

Strictly fictional synthetic identities — never uses real patient information.
"""
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import (
    Allergy,
    ConsentGrant,
    Consultation,
    Diagnosis,
    DoctorProfile,
    EmergencyProfile,
    Followup,
    Hospital,
    Investigation,
    InvestigationResult,
    MedicationEvent,
    Medicine,
    PatientProfile,
    TreatmentOutcome,
    User,
)
from app.services import memory


def seed_synthetic_demo(db: Session, *, sync_memory: bool = True) -> dict[str, Any]:
    """Ensure synthetic demo hospitals, admin, doctors, and a patient journey exist idempotently."""
    today = date.today()

    # 1. Hospitals
    h_district = db.query(Hospital).filter(Hospital.name == "Baruipur Sub-Divisional Hospital").first()
    if not h_district:
        h_district = Hospital(
            name="Baruipur Sub-Divisional Hospital",
            city="Baruipur",
            district="South 24 Parganas",
            state="West Bengal",
            hospital_type="District / Sub-Divisional Hospital",
        )
        db.add(h_district)

    h_tertiary = db.query(Hospital).filter(Hospital.name == "SSKM Tertiary Referral Hospital (Synthetic Demo)").first()
    if not h_tertiary:
        h_tertiary = Hospital(
            name="SSKM Tertiary Referral Hospital (Synthetic Demo)",
            city="Kolkata",
            district="Kolkata",
            state="West Bengal",
            hospital_type="Tertiary Teaching Hospital",
        )
        db.add(h_tertiary)
    db.flush()

    # 2. Admin account
    admin_user = db.query(User).filter(User.email == "admin@medledger.demo").first()
    if not admin_user:
        admin_user = User(
            email="admin@medledger.demo",
            phone="+91-9000000001",
            password_hash=hash_password("MedLedgerAdmin#2026"),
            role="admin",
            full_name="MedLedger Platform Admin",
            preferred_language="en",
        )
        db.add(admin_user)
        db.flush()

    # 3. Doctor A (Hospital A - Baruipur)
    doc_a_user = db.query(User).filter(User.email == "dr.sen@medledger.demo").first()
    if not doc_a_user:
        doc_a_user = User(
            email="dr.sen@medledger.demo",
            phone="+91-9000000011",
            password_hash=hash_password("DoctorDemo#2026"),
            role="doctor",
            full_name="Dr. Anirban Sen",
            preferred_language="bn",
        )
        db.add(doc_a_user)
        db.flush()
        doc_a = DoctorProfile(
            user_id=doc_a_user.id,
            hospital_id=h_district.id,
            hospital_name=h_district.name,
            medical_registration_number="WBMC-SYN-40218",
            speciality="General Medicine",
            verification_status="verified",
            verified_by_admin_id=admin_user.id,
            verified_at=datetime.now(timezone.utc),
        )
        db.add(doc_a)
        db.flush()
    else:
        doc_a = db.query(DoctorProfile).filter(DoctorProfile.user_id == doc_a_user.id).first()

    # 4. Doctor B (Hospital B - Kolkata Referral)
    doc_b_user = db.query(User).filter(User.email == "dr.chatterjee@medledger.demo").first()
    if not doc_b_user:
        doc_b_user = User(
            email="dr.chatterjee@medledger.demo",
            phone="+91-9000000022",
            password_hash=hash_password("DoctorDemo#2026"),
            role="doctor",
            full_name="Dr. Sohini Chatterjee",
            preferred_language="en",
        )
        db.add(doc_b_user)
        db.flush()
        doc_b = DoctorProfile(
            user_id=doc_b_user.id,
            hospital_id=h_tertiary.id,
            hospital_name=h_tertiary.name,
            medical_registration_number="WBMC-SYN-77891",
            speciality="Internal Medicine & Infectious Disease",
            verification_status="verified",
            verified_by_admin_id=admin_user.id,
            verified_at=datetime.now(timezone.utc),
        )
        db.add(doc_b)
        db.flush()
    else:
        doc_b = db.query(DoctorProfile).filter(DoctorProfile.user_id == doc_b_user.id).first()

    # Pending doctor for Admin verification queue demonstration
    doc_pending_user = db.query(User).filter(User.email == "dr.pending@medledger.demo").first()
    if not doc_pending_user:
        doc_pending_user = User(
            email="dr.pending@medledger.demo",
            phone="+91-9000000033",
            password_hash=hash_password("DoctorDemo#2026"),
            role="doctor",
            full_name="Dr. Subhashis Roy",
            preferred_language="bn",
        )
        db.add(doc_pending_user)
        db.flush()
        db.add(
            DoctorProfile(
                user_id=doc_pending_user.id,
                hospital_id=h_tertiary.id,
                hospital_name="NRS Medical Referral Demo Unit",
                medical_registration_number="WBMC-SYN-99104",
                speciality="Pulmonology",
                verification_status="pending",
            )
        )
        db.flush()

    # 5. Synthetic Patient (Ramesh Mondal)
    patient_user = db.query(User).filter(User.email == "ramesh.patient@medledger.demo").first()
    created_patient = False
    if not patient_user:
        created_patient = True
        patient_user = User(
            email="ramesh.patient@medledger.demo",
            phone="+91-9000000101",
            password_hash=hash_password("PatientDemo#2026"),
            role="patient",
            full_name="Ramesh Mondal (Synthetic)",
            preferred_language="bn",
        )
        db.add(patient_user)
        db.flush()

        patient = PatientProfile(
            user_id=patient_user.id,
            medledger_patient_code="ML-WB-2026-0101",
            date_of_birth=date(1978, 4, 14),
            gender="Male",
            blood_group="O+",
            blood_group_confirmed=True,
            address="Ward 7, Baruipur",
            district="South 24 Parganas",
            emergency_contact_name="Mita Mondal (Spouse)",
            emergency_contact_phone="+91-9000000102",
            geniffy_space_id="pending",
        )
        db.add(patient)
        db.flush()
        patient.geniffy_space_id = memory.space_for(patient.id)
        db.add(patient)

        db.add(
            EmergencyProfile(
                patient_id=patient.id,
                share_allergies=True,
                share_medicines=True,
                share_conditions=True,
                share_blood_group=True,
                share_emergency_contact=True,
                emergency_notes="Carry list of penicillin allergy. Synthetic demo patient.",
                is_active=True,
            )
        )
        db.flush()
    else:
        patient = db.query(PatientProfile).filter(PatientProfile.user_id == patient_user.id).first()

    if created_patient:
        # Consultation 1 at Hospital A (18 days ago)
        c1_date = today - timedelta(days=18)
        c1 = Consultation(
            patient_id=patient.id,
            doctor_id=doc_a.id if doc_a else None,
            hospital_id=h_district.id,
            hospital_name=h_district.name,
            doctor_name="Dr. Anirban Sen",
            visit_date=c1_date,
            reason_for_visit="High-grade intermittent fever and dry cough for 5 days",
            clinical_notes="Initial evaluation at Baruipur. Started empirical antibiotic course and ordered CBC.",
            original_text="জ্বর ও কাশির জন্য বারুইপুর হাসপাতালে দেখানো হয়েছে।",
            language="bn",
            source_type="doctor_entry",
            author_name="Dr. Anirban Sen",
            verification_status="verified",
            created_by_user_id=doc_a_user.id,
        )
        db.add(c1)
        db.flush()

        d1 = Diagnosis(
            patient_id=patient.id,
            consultation_id=c1.id,
            condition_name="Acute Febrile Illness / Suspected Lower Respiratory Tract Infection",
            status="active",
            diagnosed_date=c1_date,
            source_type="doctor_entry",
            author_name="Dr. Anirban Sen",
            verification_status="verified",
        )
        db.add(d1)

        # Recorded Allergy: Penicillin (severe rash)
        a1 = Allergy(
            patient_id=patient.id,
            allergen="Penicillin",
            reaction="Generalized urticarial rash and lip swelling",
            severity="severe",
            recorded_date=c1_date,
            source_type="doctor_entry",
            author_name="Dr. Anirban Sen",
            verification_status="verified",
            notes="Avoid beta-lactam penicillin derivatives including Amoxicillin.",
        )
        db.add(a1)

        # Discontinued Medicine (Azithromycin stopped due to GI intolerance / inadequate fever resolution)
        m1 = Medicine(
            patient_id=patient.id,
            consultation_id=c1.id,
            name="Azithromycin",
            dosage="500 mg",
            frequency="Once daily",
            duration="5 days",
            prescribed_date=c1_date,
            start_date=c1_date,
            end_date=today - timedelta(days=14),
            prescribing_doctor="Dr. Anirban Sen",
            hospital_name=h_district.name,
            status="discontinued_by_doctor",
            side_effects="Nausea and gastric discomfort",
            doctor_outcome="Fever persisted after 4 days; switched therapy.",
            source_type="doctor_entry",
            author_name="Dr. Anirban Sen",
            verification_status="verified",
        )
        db.add(m1)
        db.flush()

        db.add(
            MedicationEvent(
                medicine_id=m1.id,
                patient_id=patient.id,
                event_type="prescribed",
                new_status="active",
                new_dosage="500 mg",
                reason="Empirical coverage for febrile respiratory illness",
                recorded_by_name="Dr. Anirban Sen",
                recorded_by_role="doctor",
                event_date=c1_date,
                source_type="doctor_entry",
                verification_status="verified",
            )
        )
        db.add(
            MedicationEvent(
                medicine_id=m1.id,
                patient_id=patient.id,
                event_type="discontinued_by_doctor",
                previous_status="active",
                new_status="discontinued_by_doctor",
                reason="Switched due to persistent fever and nausea",
                recorded_by_name="Dr. Anirban Sen",
                recorded_by_role="doctor",
                event_date=today - timedelta(days=14),
                source_type="doctor_entry",
                verification_status="verified",
            )
        )

        # Active Medicine
        m2 = Medicine(
            patient_id=patient.id,
            consultation_id=c1.id,
            name="Paracetamol",
            dosage="650 mg",
            frequency="SOS for fever > 100°F",
            duration="As needed",
            prescribed_date=today - timedelta(days=14),
            start_date=today - timedelta(days=14),
            prescribing_doctor="Dr. Anirban Sen",
            hospital_name=h_district.name,
            status="active",
            patient_response="Temporary fever relief for 4-5 hours.",
            source_type="doctor_entry",
            author_name="Dr. Anirban Sen",
            verification_status="verified",
        )
        db.add(m2)
        db.flush()
        db.add(
            MedicationEvent(
                medicine_id=m2.id,
                patient_id=patient.id,
                event_type="prescribed",
                new_status="active",
                new_dosage="650 mg",
                reason="Antipyretic support",
                recorded_by_name="Dr. Anirban Sen",
                recorded_by_role="doctor",
                event_date=today - timedelta(days=14),
                source_type="doctor_entry",
                verification_status="verified",
            )
        )

        # Outcome record
        db.add(
            TreatmentOutcome(
                patient_id=patient.id,
                consultation_id=c1.id,
                medicine_id=m1.id,
                treatment_name="Azithromycin 500 mg",
                outcome_status="no_change",
                side_effects="Nausea",
                patient_feedback="ওষুধ খাওয়ার পরেও জ্বর কমেনি এবং বমি ভাব ছিল।",
                doctor_notes="Discontinued Azithromycin; referred for tertiary review if fever recurs.",
                recorded_date=today - timedelta(days=14),
                recorded_by_name="Dr. Anirban Sen",
                source_type="doctor_entry",
                verification_status="verified",
            )
        )

        # Recent CBC Investigation (10 days ago — inside 30-day lookback!)
        inv_date = today - timedelta(days=10)
        inv = Investigation(
            patient_id=patient.id,
            consultation_id=c1.id,
            test_name="Complete Blood Count (CBC)",
            test_category="Hematology",
            ordered_date=inv_date,
            completed_date=inv_date,
            hospital_or_lab="Baruipur District Lab",
            status="completed",
            source_type="doctor_entry",
            author_name="Dr. Anirban Sen",
            verification_status="verified",
        )
        db.add(inv)
        db.flush()
        db.add_all(
            [
                InvestigationResult(
                    investigation_id=inv.id,
                    patient_id=patient.id,
                    parameter_name="Hemoglobin",
                    result_value="12.1",
                    unit="g/dL",
                    reference_range="13.0 - 17.0",
                    abnormal_flag="low",
                    result_date=inv_date,
                ),
                InvestigationResult(
                    investigation_id=inv.id,
                    patient_id=patient.id,
                    parameter_name="WBC Count",
                    result_value="11,800",
                    unit="/uL",
                    reference_range="4,000 - 11,000",
                    abnormal_flag="high",
                    result_date=inv_date,
                ),
                InvestigationResult(
                    investigation_id=inv.id,
                    patient_id=patient.id,
                    parameter_name="Platelet Count",
                    result_value="1,95,000",
                    unit="/uL",
                    reference_range="1,50,000 - 4,50,000",
                    abnormal_flag="normal",
                    result_date=inv_date,
                ),
            ]
        )

        # Pending Follow-up
        db.add(
            Followup(
                patient_id=patient.id,
                consultation_id=c1.id,
                title="Specialist Internal Medicine review at SSKM Kolkata if fever recurs",
                due_date=today + timedelta(days=3),
                hospital_name=h_tertiary.name,
                doctor_name="Dr. Sohini Chatterjee",
                specialist_type="Internal Medicine",
                instructions="Carry prior CBC report and medication change history.",
                unresolved_questions="Evaluate persistent evening temperature spikes.",
                status="pending",
                source_type="doctor_entry",
                author_name="Dr. Anirban Sen",
            )
        )

        # Active consent grant for Doctor A (Hospital A) so Doctor A's consultation history is accessible;
        # Doctor B (Hospital B) does NOT yet have consent — demonstrating the explicit consent workflow!
        if doc_a:
            db.add(
                ConsentGrant(
                    patient_id=patient.id,
                    doctor_id=doc_a.id,
                    hospital_name=h_district.name,
                    reason_for_access="Primary district hospital follow-up",
                    allowed_categories=["all"],
                    granted_at=datetime.now(timezone.utc) - timedelta(days=18),
                    expires_at=datetime.now(timezone.utc) + timedelta(days=12),
                    status="active",
                )
            )
        db.flush()

        if sync_memory:
            inv_date = today - timedelta(days=10)
            events = [
                ("visit", f"Visited {h_district.name} with Dr. Anirban Sen for high-grade intermittent fever and dry cough.", c1_date.isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-c1-{patient.id}"),
                ("allergy", "Severe Penicillin allergy: generalized urticarial rash and lip swelling. Avoid penicillin/amoxicillin.", c1_date.isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-a1-{patient.id}"),
                ("medicine", "Azithromycin 500 mg prescribed at Baruipur Hospital, then discontinued by Dr. Anirban Sen due to nausea and persistent fever.", (today - timedelta(days=14)).isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-m1-{patient.id}"),
                ("medicine", "Active medicine: Paracetamol 650 mg SOS for fever.", (today - timedelta(days=14)).isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-m2-{patient.id}"),
                ("investigation", f"CBC completed at Baruipur District Lab on {inv_date.isoformat()}: Hb 12.1 g/dL (low), WBC 11,800/uL (high), Platelets 1,95,000/uL.", inv_date.isoformat(), "Baruipur District Lab", "Dr. Anirban Sen", "verified", f"seed-inv1-{patient.id}"),
            ]
            for cat, txt, dt_str, hosp, auth, ver, ikey in events:
                memory.remember(
                    db,
                    patient_id=patient.id,
                    category=cat,
                    content=txt,
                    source_type="doctor_entry",
                    author_name=auth,
                    verification_status=ver,
                    event_date=dt_str,
                    hospital_name=hosp,
                    idempotency_key=ikey,
                    patient_name=patient_user.full_name,
                )
    elif sync_memory and patient:
        # Promote existing mock seed memories if Geniffy live mode was enabled after initial seed
        c1_date = today - timedelta(days=18)
        inv_date = today - timedelta(days=10)
        events = [
            ("visit", f"Visited {h_district.name} with Dr. Anirban Sen for high-grade intermittent fever and dry cough.", c1_date.isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-c1-{patient.id}"),
            ("allergy", "Severe Penicillin allergy: generalized urticarial rash and lip swelling. Avoid penicillin/amoxicillin.", c1_date.isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-a1-{patient.id}"),
            ("medicine", "Azithromycin 500 mg prescribed at Baruipur Hospital, then discontinued by Dr. Anirban Sen due to nausea and persistent fever.", (today - timedelta(days=14)).isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-m1-{patient.id}"),
            ("medicine", "Active medicine: Paracetamol 650 mg SOS for fever.", (today - timedelta(days=14)).isoformat(), h_district.name, "Dr. Anirban Sen", "verified", f"seed-m2-{patient.id}"),
            ("investigation", f"CBC completed at Baruipur District Lab on {inv_date.isoformat()}: Hb 12.1 g/dL (low), WBC 11,800/uL (high), Platelets 1,95,000/uL.", inv_date.isoformat(), "Baruipur District Lab", "Dr. Anirban Sen", "verified", f"seed-inv1-{patient.id}"),
        ]
        for cat, txt, dt_str, hosp, auth, ver, ikey in events:
            memory.remember(
                db,
                patient_id=patient.id,
                category=cat,
                content=txt,
                source_type="doctor_entry",
                author_name=auth,
                verification_status=ver,
                event_date=dt_str,
                hospital_name=hosp,
                idempotency_key=ikey,
                patient_name=patient_user.full_name,
            )

    db.commit()
    return {
        "seeded": True,
        "patient_code": patient.medledger_patient_code,
        "patient_email": "ramesh.patient@medledger.demo",
        "doctor_a_email": "dr.sen@medledger.demo",
        "doctor_b_email": "dr.chatterjee@medledger.demo",
        "pending_doctor_email": "dr.pending@medledger.demo",
        "admin_email": "admin@medledger.demo",
    }
