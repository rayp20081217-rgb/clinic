document.addEventListener("DOMContentLoaded", () => {

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("ClinicCare Supabase client not found.");
        alert("Database connection failed. Please reload the page.");
        return;
    }

    // ==============================
    // DOM ELEMENTS
    // ==============================

    const patientForm = document.getElementById("patientForm");
    const patientFormSection = document.getElementById("patientFormSection");
    const openPatientForm = document.getElementById("openPatientForm");
    const closePatientForm = document.getElementById("closePatientForm");
    const resetPatientForm = document.getElementById("resetPatientForm");

    const patientTableBody = document.getElementById("patientTableBody");
    const patientSearch = document.getElementById("patientSearch");
    const genderFilter = document.getElementById("genderFilter");
    const exportPatients = document.getElementById("exportPatients");

    const patientRecordId = document.getElementById("patientRecordId");
    const formTitle = document.getElementById("formTitle");
    const savePatient = document.getElementById("savePatient");

    const firstName = document.getElementById("firstName");
    const lastName = document.getElementById("lastName");
    const dateOfBirth = document.getElementById("dateOfBirth");
    const gender = document.getElementById("gender");
    const phone = document.getElementById("phone");
    const email = document.getElementById("email");
    const address = document.getElementById("address");
    const emergencyContact = document.getElementById("emergencyContact");
    const bloodGroup = document.getElementById("bloodGroup");
    const registrationDate = document.getElementById("registrationDate");

    const totalPatients = document.getElementById("totalPatients");
    const malePatients = document.getElementById("malePatients");
    const femalePatients = document.getElementById("femalePatients");
    const todayPatients = document.getElementById("todayPatients");

    // ==============================
    // CHECK ELEMENTS
    // ==============================

    if (!patientForm || !patientFormSection || !openPatientForm) {
        console.error("Patient form elements are missing.");
        return;
    }

    // ==============================
    // STATE
    // ==============================

    let patients = [];

    // ==============================
    // FORM OPENING
    // ==============================

    openPatientForm.addEventListener("click", () => {
        resetForm();
        patientFormSection.hidden = false;
        patientFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    // ==============================
    // FORM CLOSING
    // ==============================

    if (closePatientForm) {
        closePatientForm.addEventListener("click", closeForm);
    }

    if (resetPatientForm) {
        resetPatientForm.addEventListener("click", resetForm);
    }

    function closeForm() {
        patientFormSection.hidden = true;
        resetForm();
    }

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

        if (registrationDate) {
            registrationDate.value = new Date().toISOString().split("T")[0];
        }
    }

    // ==============================
    // LOAD PATIENTS
    // ==============================

    async function loadPatients() {

        if (patientTableBody) {
            patientTableBody.innerHTML = `
                <tr>
                    <td colspan="8">Loading patients...</td>
                </tr>
            `;
        }

        try {

            const { data, error } = await supabase
                .from("patients")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) throw error;

            patients = data || [];

            renderPatients(patients);
            updateStatistics(patients);

        } catch (error) {

            console.error("Load patients error:", error);

            if (patientTableBody) {
                patientTableBody.innerHTML = `
                    <tr>
                        <td colspan="8">
                            Unable to load patients.
                            ${escapeHTML(error.message)}
                        </td>
                    </tr>
                `;
            }
        }
    }

    // ==============================
    // RENDER PATIENTS
    // ==============================

    function renderPatients(list) {

        if (!patientTableBody) return;

        if (!list.length) {
            patientTableBody.innerHTML = `
                <tr>
                    <td colspan="8">No patients found.</td>
                </tr>
            `;
            return;
        }

        patientTableBody.innerHTML = list.map(patient => {

            const fullName =
                patient.full_name ||
                `${patient.first_name || ""} ${patient.last_name || ""}`;

            return `
                <tr>
                    <td>${escapeHTML(patient.patient_number || "-")}</td>
                    <td>${escapeHTML(fullName)}</td>
                    <td>${escapeHTML(patient.gender || "-")}</td>
                    <td>${calculateAge(patient.date_of_birth)}</td>
                    <td>${escapeHTML(patient.phone || "-")}</td>
                    <td>${escapeHTML(patient.email || "-")}</td>
                    <td>${escapeHTML(patient.registration_date || patient.created_at?.split("T")[0] || "-")}</td>
                    <td>
                        <button type="button"
                            class="editPatientBtn"
                            data-id="${escapeHTML(patient.id)}">
                            Edit
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        // Edit buttons

        patientTableBody.querySelectorAll(".editPatientBtn")
            .forEach(button => {

                button.addEventListener("click", () => {

                    const patient = patients.find(
                        p => p.id === button.dataset.id
                    );

                    if (patient) {
                        editPatient(patient);
                    }

                });

            });

    }

    // ==============================
    // CALCULATE AGE
    // ==============================

    function calculateAge(dob) {

        if (!dob) return "-";

        const birthDate = new Date(dob);
        const today = new Date();

        let age = today.getFullYear() - birthDate.getFullYear();

        const monthDifference =
            today.getMonth() - birthDate.getMonth();

        if (
            monthDifference < 0 ||
            (monthDifference === 0 &&
                today.getDate() < birthDate.getDate())
        ) {
            age--;
        }

        return age >= 0 ? age : "-";
    }

    // ==============================
    // EDIT PATIENT
    // ==============================

    function editPatient(patient) {

        patientFormSection.hidden = false;

        if (patientRecordId) {
            patientRecordId.value = patient.id;
        }

        const names = (patient.full_name || "").trim().split(/\s+/);

        firstName.value = patient.first_name || names[0] || "";
        lastName.value = patient.last_name || names.slice(1).join(" ") || "";

        dateOfBirth.value = patient.date_of_birth || "";
        gender.value = patient.gender || "";
        phone.value = patient.phone || "";
        email.value = patient.email || "";
        address.value = patient.address || "";
        emergencyContact.value = patient.emergency_contact || "";
        bloodGroup.value = patient.blood_group || "";
        registrationDate.value = patient.registration_date || "";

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

    }

    // ==============================
    // SAVE PATIENT
    // ==============================

    patientForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        if (savePatient) {
            savePatient.disabled = true;
            savePatient.textContent = "Saving...";
        }

        try {

            const { data: authData, error: authError } =
                await supabase.auth.getUser();

            if (authError) throw authError;

            const user = authData.user;

            if (!user) {
                throw new Error("Your session has expired. Please log in again.");
            }

            const first = firstName.value.trim();
            const last = lastName.value.trim();

            if (!first || !last) {
                throw new Error("First name and last name are required.");
            }

            const fullName = `${first} ${last}`.trim();

            const existingId = patientRecordId
                ? patientRecordId.value.trim()
                : "";

            const payload = {

                first_name: first,
                last_name: last,
                full_name: fullName,

                date_of_birth: dateOfBirth.value,
                gender: gender.value,

                phone: phone.value.trim() || null,
                email: email.value.trim() || null,
                address: address.value.trim() || null,

                emergency_contact:
                    emergencyContact.value.trim() || null,

                blood_group:
                    bloodGroup.value || null,

                registration_date:
                    registrationDate.value || new Date().toISOString().split("T")[0]

            };

            // UPDATE

            if (existingId) {

                const { error } = await supabase
                    .from("patients")
                    .update(payload)
                    .eq("id", existingId);

                if (error) throw error;

                alert("Patient updated successfully.");

            }

            // INSERT

            else {

                payload.patient_number =
                    "CC-" +
                    Date.now().toString() +
                    "-" +
                    Math.floor(Math.random() * 1000)
                        .toString()
                        .padStart(3, "0");

                payload.created_by = user.id;

                const { error } = await supabase
                    .from("patients")
                    .insert([payload]);

                if (error) throw error;

                alert("Patient registered successfully.");

            }

            closeForm();

            await loadPatients();

        } catch (error) {

            console.error("Save patient error:", error);

            alert(
                "Failed to save patient:\n" +
                error.message
            );

        } finally {

            if (savePatient) {
                savePatient.disabled = false;
                savePatient.textContent = patientRecordId?.value
                    ? "Update Patient"
                    : "Save Patient";
            }

        }

    });

    // ==============================
    // SEARCH
    // ==============================

    if (patientSearch) {

        patientSearch.addEventListener("input", filterPatients);

    }

    if (genderFilter) {

        genderFilter.addEventListener("change", filterPatients);

    }

    function filterPatients() {

        const searchTerm = patientSearch
            ? patientSearch.value.toLowerCase().trim()
            : "";

        const selectedGender = genderFilter
            ? genderFilter.value
            : "";

        const filtered = patients.filter(patient => {

            const fullName =
                patient.full_name ||
                `${patient.first_name || ""} ${patient.last_name || ""}`;

            const matchesSearch =
                fullName.toLowerCase().includes(searchTerm) ||
                (patient.patient_number || "").toLowerCase().includes(searchTerm) ||
                (patient.phone || "").toLowerCase().includes(searchTerm) ||
                (patient.email || "").toLowerCase().includes(searchTerm);

            const matchesGender =
                !selectedGender ||
                patient.gender === selectedGender;

            return matchesSearch && matchesGender;

        });

        renderPatients(filtered);

    }

    // ==============================
    // STATISTICS
    // ==============================

    function updateStatistics(list) {

        const today = new Date().toISOString().split("T")[0];

        if (totalPatients) {
            totalPatients.textContent = list.length;
        }

        if (malePatients) {
            malePatients.textContent =
                list.filter(p => p.gender === "Male").length;
        }

        if (femalePatients) {
            femalePatients.textContent =
                list.filter(p => p.gender === "Female").length;
        }

        if (todayPatients) {
            todayPatients.textContent =
                list.filter(p =>
                    (p.registration_date || p.created_at?.split("T")[0]) === today
                ).length;
        }

    }

    // ==============================
    // CSV EXPORT
    // ==============================

    if (exportPatients) {

        exportPatients.addEventListener("click", exportCSV);

    }

    function exportCSV() {

        if (!patients.length) {
            alert("There are no patients to export.");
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
            patient.full_name,
            patient.gender,
            patient.date_of_birth,
            patient.phone,
            patient.email,
            patient.address,
            patient.blood_group,
            patient.emergency_contact,
            patient.registration_date

        ]);

        const csv = [headers, ...rows]
            .map(row =>
                row.map(value =>
                    `"${String(value ?? "").replace(/"/g, '""')}"`
                ).join(",")
            )
            .join("\n");

        const blob = new Blob([csv], {
            type: "text/csv;charset=utf-8;"
        });

        const link = document.createElement("a");

        link.href = URL.createObjectURL(blob);
        link.download = "ClinicCare_Patients.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(link.href);

    }

    // ==============================
    // HTML ESCAPING
    // ==============================

    function escapeHTML(value) {

        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");

    }

    // ==============================
    // INITIALIZATION
    // ==============================

    resetForm();
    loadPatients();

});
