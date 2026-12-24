// ======================================================
// CLINICCARE - PATIENTS MODULE
// Complete JavaScript
// ======================================================

document.addEventListener("DOMContentLoaded", () => {

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("Supabase client is unavailable.");
        alert("Database connection unavailable.");
        return;
    }

    // ==================================================
    // ELEMENTS
    // ==================================================

    const getElement = id => document.getElementById(id);

    const patientForm = getElement("patientForm");
    const patientFormSection = getElement("patientFormSection");
    const openPatientForm = getElement("openPatientForm");
    const closePatientForm = getElement("closePatientForm");
    const resetPatientForm = getElement("resetPatientForm");

    const patientTableBody = getElement("patientTableBody");
    const patientSearch = getElement("patientSearch");
    const genderFilter = getElement("genderFilter");
    const exportPatients = getElement("exportPatients");

    const patientRecordId = getElement("patientRecordId");
    const formTitle = getElement("formTitle");
    const savePatient = getElement("savePatient");

    const fields = {
        firstName: getElement("firstName"),
        lastName: getElement("lastName"),
        dateOfBirth: getElement("dateOfBirth"),
        gender: getElement("gender"),
        phone: getElement("phone"),
        email: getElement("email"),
        address: getElement("address"),
        emergencyContact: getElement("emergencyContact"),
        bloodGroup: getElement("bloodGroup"),
        registrationDate: getElement("registrationDate")
    };

    const totalPatients = getElement("totalPatients");
    const malePatients = getElement("malePatients");
    const femalePatients = getElement("femalePatients");
    const todayPatients = getElement("todayPatients");

    // ==================================================
    // REQUIRED ELEMENT CHECK
    // ==================================================

    if (
        !patientForm ||
        !patientFormSection ||
        !openPatientForm ||
        !patientTableBody ||
        !fields.firstName ||
        !fields.lastName
    ) {
        console.error("Required Patients HTML elements are missing.");
        return;
    }

    // ==================================================
    // STATE
    // ==================================================

    let patients = [];
    let isSaving = false;

    // ==================================================
    // UTILITIES
    // ==================================================

    function getLocalDate() {
        const date = new Date();

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function getValue(field) {
        return field ? field.value.trim() : "";
    }

    function setValue(field, value) {
        if (field) {
            field.value = value ?? "";
        }
    }

    function calculateAge(dateValue) {
        if (!dateValue) return "-";

        const birth = new Date(dateValue + "T00:00:00");

        if (Number.isNaN(birth.getTime())) return "-";

        const today = new Date();

        let age = today.getFullYear() - birth.getFullYear();

        if (
            today.getMonth() < birth.getMonth() ||
            (
                today.getMonth() === birth.getMonth() &&
                today.getDate() < birth.getDate()
            )
        ) {
            age--;
        }

        return age >= 0 ? age : "-";
    }

    function generatePatientNumber() {
        const randomPart = Math.floor(
            1000 + Math.random() * 9000
        );

        return `CC-${Date.now()}-${randomPart}`;
    }

    function notify(message) {
        alert(message);
    }

    // ==================================================
    // FORM MANAGEMENT
    // ==================================================

    function resetForm() {
        patientForm.reset();

        if (patientRecordId) {
            patientRecordId.value = "";
        }

        if (formTitle) {
            formTitle.textContent = "Register New Patient";
        }

        if (savePatient) {
            savePatient.textContent = "Save Patient";
            savePatient.disabled = false;
        }

        setValue(fields.registrationDate, getLocalDate());
    }

    function openForm() {
        resetForm();

        patientFormSection.hidden = false;

        patientFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function closeForm() {
        patientFormSection.hidden = true;
        resetForm();
    }

    openPatientForm.addEventListener("click", openForm);

    closePatientForm?.addEventListener("click", closeForm);

    resetPatientForm?.addEventListener("click", resetForm);

    // ==================================================
    // LOAD PATIENTS
    // ==================================================

    async function loadPatients() {

        patientTableBody.innerHTML = `
            <tr>
                <td colspan="8">Loading patients...</td>
            </tr>
        `;

        try {

            const { data, error } = await supabase
                .from("patients")
                .select("*")
                .order("created_at", {
                    ascending: false
                });

            if (error) throw error;

            patients = data || [];

            renderPatients();
            updateStatistics();

        } catch (error) {

            console.error("Patient loading error:", error);

            patientTableBody.innerHTML = `
                <tr>
                    <td colspan="8">
                        Unable to load patient records.
                    </td>
                </tr>
            `;

            notify("Failed to load patients: " + error.message);
        }
    }

    // ==================================================
    // RENDER PATIENTS
    // ==================================================

    function renderPatients() {

        const searchTerm =
            patientSearch?.value.toLowerCase().trim() || "";

        const selectedGender =
            genderFilter?.value || "";

        const filteredPatients = patients.filter(patient => {

            const name = (
                patient.full_name ||
                `${patient.first_name || ""} ${patient.last_name || ""}`
            ).toLowerCase();

            const number =
                String(patient.patient_number || "").toLowerCase();

            const phone =
                String(patient.phone || "").toLowerCase();

            const email =
                String(patient.email || "").toLowerCase();

            const matchesSearch =
                name.includes(searchTerm) ||
                number.includes(searchTerm) ||
                phone.includes(searchTerm) ||
                email.includes(searchTerm);

            const matchesGender =
                !selectedGender ||
                patient.gender === selectedGender;

            return matchesSearch && matchesGender;
        });

        if (!filteredPatients.length) {

            patientTableBody.innerHTML = `
                <tr>
                    <td colspan="8">
                        No patients found.
                    </td>
                </tr>
            `;

            return;
        }

        patientTableBody.innerHTML = filteredPatients.map(patient => {

            const fullName = patient.full_name ||
                `${patient.first_name || ""} ${patient.last_name || ""}`.trim();

            return `
                <tr>

                    <td>
                        ${escapeHTML(patient.patient_number || "-")}
                    </td>

                    <td>
                        ${escapeHTML(fullName)}
                    </td>

                    <td>
                        ${escapeHTML(patient.gender || "-")}
                    </td>

                    <td>
                        ${calculateAge(patient.date_of_birth)}
                    </td>

                    <td>
                        ${escapeHTML(patient.phone || "-")}
                    </td>

                    <td>
                        ${escapeHTML(patient.email || "-")}
                    </td>

                    <td>
                        ${escapeHTML(patient.registration_date || "-")}
                    </td>

                    <td>
                        <button
                            type="button"
                            class="editPatientBtn"
                            data-id="${escapeHTML(patient.id)}"
                        >
                            Edit
                        </button>
                    </td>

                </tr>
            `;

        }).join("");
    }

    // ==================================================
    // EDIT PATIENT - EVENT DELEGATION
    // ==================================================

    patientTableBody.addEventListener("click", event => {

        const button = event.target.closest(".editPatientBtn");

        if (!button || !patientTableBody.contains(button)) {
            return;
        }

        const patientId = button.dataset.id;

        const patient = patients.find(item =>
            String(item.id) === String(patientId)
        );

        if (!patient) {
            console.error("Patient record not found:", patientId);
            notify("Patient record could not be found.");
            return;
        }

        editPatient(patient);
    });

    // ==================================================
    // EDIT PATIENT
    // ==================================================

    function editPatient(patient) {

        resetForm();

        patientFormSection.hidden = false;

        if (patientRecordId) {
            patientRecordId.value = patient.id;
        }

        let first = patient.first_name || "";
        let last = patient.last_name || "";

        if ((!first || !last) && patient.full_name) {

            const parts = patient.full_name.trim().split(/\s+/);

            first = first || parts[0] || "";
            last = last || parts.slice(1).join(" ");
        }

        setValue(fields.firstName, first);
        setValue(fields.lastName, last);

        setValue(fields.dateOfBirth, patient.date_of_birth);
        setValue(fields.gender, patient.gender);
        setValue(fields.phone, patient.phone);
        setValue(fields.email, patient.email);
        setValue(fields.address, patient.address);
        setValue(fields.emergencyContact, patient.emergency_contact);
        setValue(fields.bloodGroup, patient.blood_group);

        setValue(
            fields.registrationDate,
            patient.registration_date || getLocalDate()
        );

        if (formTitle) {
            formTitle.textContent = "Edit Patient";
        }

        if (savePatient) {
            savePatient.textContent = "Update Patient";
        }

        patientFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        console.log("Editing patient:", patient.id);
    }

    // ==================================================
    // VALIDATION
    // ==================================================

    function validatePatient() {

        const first = getValue(fields.firstName);
        const last = getValue(fields.lastName);

        const dob = getValue(fields.dateOfBirth);
        const selectedGender = getValue(fields.gender);

        if (!first || !last) {
            notify("First name and last name are required.");
            return false;
        }

        if (!dob) {
            notify("Please enter the date of birth.");
            return false;
        }

        const birthDate = new Date(dob + "T00:00:00");

        if (
            Number.isNaN(birthDate.getTime()) ||
            birthDate > new Date()
        ) {
            notify("Please enter a valid date of birth.");
            return false;
        }

        if (!selectedGender) {
            notify("Please select a gender.");
            return false;
        }

        const emailValue = getValue(fields.email);

        if (
            emailValue &&
            fields.email &&
            !fields.email.validity.valid
        ) {
            notify("Please enter a valid email address.");
            return false;
        }

        return true;
    }

    // ==================================================
    // SAVE / UPDATE PATIENT
    // ==================================================

    patientForm.addEventListener("submit", async event => {

        event.preventDefault();

        if (isSaving) return;

        if (!validatePatient()) return;

        isSaving = true;

        if (savePatient) {
            savePatient.disabled = true;
            savePatient.textContent = "Saving...";
        }

        try {

            const {
                data: userData,
                error: userError
            } = await supabase.auth.getUser();

            if (userError) throw userError;

            const user = userData.user;

            if (!user) {
                throw new Error("You are not logged in.");
            }

            const first = getValue(fields.firstName);
            const last = getValue(fields.lastName);

            const payload = {

                first_name: first,
                last_name: last,

                full_name: `${first} ${last}`,

                date_of_birth: getValue(fields.dateOfBirth),

                gender: getValue(fields.gender),

                phone: getValue(fields.phone) || null,

                email: getValue(fields.email) || null,

                address: getValue(fields.address) || null,

                emergency_contact:
                    getValue(fields.emergencyContact) || null,

                blood_group:
                    getValue(fields.bloodGroup) || null,

                registration_date:
                    getValue(fields.registrationDate) || getLocalDate()
            };

            const recordId =
                patientRecordId?.value.trim() || "";

            // UPDATE EXISTING PATIENT

            if (recordId) {

                const { error } = await supabase
                    .from("patients")
                    .update(payload)
                    .eq("id", recordId);

                if (error) throw error;

                notify("Patient updated successfully.");

            }

            // REGISTER NEW PATIENT

            else {

                payload.patient_number = generatePatientNumber();
                payload.created_by = user.id;

                const { error } = await supabase
                    .from("patients")
                    .insert([payload]);

                if (error) throw error;

                notify("Patient registered successfully.");
            }

            closeForm();

            await loadPatients();

        } catch (error) {

            console.error("Patient save error:", error);

            notify(
                "Failed to save patient:\n" +
                error.message
            );

        } finally {

            isSaving = false;

            if (savePatient) {

                savePatient.disabled = false;

                savePatient.textContent =
                    patientRecordId?.value
                        ? "Update Patient"
                        : "Save Patient";
            }
        }
    });

    // ==================================================
    // SEARCH AND FILTER
    // ==================================================

    patientSearch?.addEventListener("input", renderPatients);

    genderFilter?.addEventListener("change", renderPatients);

    // ==================================================
    // STATISTICS
    // ==================================================

    function updateStatistics() {

        const today = getLocalDate();

        if (totalPatients) {
            totalPatients.textContent = patients.length;
        }

        if (malePatients) {
            malePatients.textContent =
                patients.filter(p => p.gender === "Male").length;
        }

        if (femalePatients) {
            femalePatients.textContent =
                patients.filter(p => p.gender === "Female").length;
        }

        if (todayPatients) {

            todayPatients.textContent = patients.filter(patient => {

                const registration =
                    patient.registration_date ||
                    patient.created_at?.substring(0, 10);

                return registration === today;

            }).length;
        }
    }

    // ==================================================
    // EXPORT PATIENTS
    // ==================================================

    exportPatients?.addEventListener("click", () => {

        if (!patients.length) {
            notify("No patient records available to export.");
            return;
        }

        const headers = [
            "Patient Number",
            "Full Name",
            "Gender",
            "Date of Birth",
            "Phone",
            "Email",
            "Address",
            "Blood Group",
            "Emergency Contact",
            "Registration Date"
        ];

        const rows = patients.map(patient => [

            patient.patient_number,

            patient.full_name ||
                `${patient.first_name || ""} ${patient.last_name || ""}`,

            patient.gender,

            patient.date_of_birth,

            patient.phone,

            patient.email,

            patient.address,

            patient.blood_group,

            patient.emergency_contact,

            patient.registration_date

        ]);

        const csvContent = [headers, ...rows]
            .map(row =>
                row.map(value =>
                    `"${String(value ?? "").replace(/"/g, '""')}"`
                ).join(",")
            )
            .join("\r\n");

        const blob = new Blob(
            ["\uFEFF" + csvContent],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "ClinicCare_Patient_Register.csv";

        document.body.appendChild(link);

        link.click();

        link.remove();

        URL.revokeObjectURL(url);
    });

    // ==================================================
    // INITIALIZATION
    // ==================================================

    resetForm();

    loadPatients();

    console.log("ClinicCare Patients JavaScript initialized.");

});
