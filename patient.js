document.addEventListener("DOMContentLoaded", () => {
    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("Supabase client is unavailable.");
        alert("Database connection unavailable.");
        return;
    }

    // =========================
    // ELEMENTS
    // =========================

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

    // =========================
    // REQUIRED ELEMENT CHECK
    // =========================

    if (!patientForm || !patientFormSection || !openPatientForm ||
        !patientTableBody || !firstName || !lastName) {

        console.error("Required patient page elements are missing.");
        return;
    }

    // =========================
    // STATE
    // =========================

    let patients = [];

    // =========================
    // FORM OPEN
    // =========================

    openPatientForm.addEventListener("click", () => {
        resetForm();
        patientFormSection.hidden = false;

        patientFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    // =========================
    // FORM CLOSE
    // =========================

    if (closePatientForm) {
        closePatientForm.addEventListener("click", closeForm);
    }

    function closeForm() {
        patientFormSection.hidden = true;
        resetForm();
    }

    // =========================
    // FORM RESET
    // =========================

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
            registrationDate.value = getLocalDate();
        }
    }

    if (resetPatientForm) {
        resetPatientForm.addEventListener("click", resetForm);
    }

    function getLocalDate() {
        const date = new Date();

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    // =========================
    // LOAD PATIENTS
    // =========================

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
                .order("created_at", { ascending: false });

            if (error) throw error;

            patients = data || [];

            renderPatients(patients);
            updateStatistics(patients);

        } catch (error) {
            console.error("Load error:", error);

            patientTableBody.innerHTML = `
                <tr>
                    <td colspan="8">
                        Failed to load patients:
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }

    // =========================
    // DISPLAY PATIENTS
    // =========================

    function renderPatients(list) {
        if (!list.length) {
            patientTableBody.innerHTML = `
                <tr>
                    <td colspan="8">No patients found.</td>
                </tr>
            `;
            return;
        }

        patientTableBody.innerHTML = list.map(patient => {
            const fullName = patient.full_name ||
                `${patient.first_name || ""} ${patient.last_name || ""}`.trim();

            return `
                <tr>
                    <td>${escapeHTML(patient.patient_number || "-")}</td>
                    <td>${escapeHTML(fullName)}</td>
                    <td>${escapeHTML(patient.gender || "-")}</td>
                    <td>${calculateAge(patient.date_of_birth)}</td>
                    <td>${escapeHTML(patient.phone || "-")}</td>
                    <td>${escapeHTML(patient.email || "-")}</td>
                    <td>${escapeHTML(patient.registration_date || "-")}</td>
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

        patientTableBody.querySelectorAll(".editPatientBtn")
            .forEach(button => {
                button.addEventListener("click", () => {
                    const patient = patients.find(
                        item => item.id === button.dataset.id
                    );

                    if (patient) {
                        editPatient(patient);
                    }
                });
            });
    }

    // =========================
    // AGE CALCULATION
    // =========================

    function calculateAge(dateOfBirthValue) {
        if (!dateOfBirthValue) return "-";

        const birth = new Date(dateOfBirthValue + "T00:00:00");
        const today = new Date();

        let age = today.getFullYear() - birth.getFullYear();

        const monthDifference =
            today.getMonth() - birth.getMonth();

        if (monthDifference < 0 ||
            (monthDifference === 0 &&
             today.getDate() < birth.getDate())) {
            age--;
        }

        return age >= 0 ? age : "-";
    }

    // =========================
    // EDIT PATIENT
    // =========================

    function editPatient(patient) {
        patientFormSection.hidden = false;

        if (patientRecordId) {
            patientRecordId.value = patient.id;
        }

        firstName.value = patient.first_name || "";
        lastName.value = patient.last_name || "";

        if ((!firstName.value || !lastName.value) &&
            patient.full_name) {

            const parts = patient.full_name.trim().split(/\s+/);

            firstName.value = patient.first_name || parts[0] || "";
            lastName.value = patient.last_name || parts.slice(1).join(" ") || "";
        }

        dateOfBirth.value = patient.date_of_birth || "";
        gender.value = patient.gender || "";
        phone.value = patient.phone || "";
        email.value = patient.email || "";
        address.value = patient.address || "";
        emergencyContact.value = patient.emergency_contact || "";
        bloodGroup.value = patient.blood_group || "";
        registrationDate.value = patient.registration_date || getLocalDate();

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

    // =========================
    // SAVE / UPDATE PATIENT
    // =========================

    patientForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (savePatient) {
            savePatient.disabled = true;
            savePatient.textContent = "Saving...";
        }

        try {
            const { data: userData, error: userError } =
                await supabase.auth.getUser();

            if (userError) throw userError;

            const user = userData.user;

            if (!user) {
                throw new Error("You are not logged in.");
            }

            const first = firstName.value.trim();
            const last = lastName.value.trim();

            if (!first || !last) {
                throw new Error("First name and last name are required.");
            }

            if (!dateOfBirth.value) {
                throw new Error("Date of birth is required.");
            }

            if (!gender.value) {
                throw new Error("Please select a gender.");
            }

            const fullName = `${first} ${last}`.trim();
            const recordId = patientRecordId?.value.trim() || "";

            // Shared data for INSERT and UPDATE

            const payload = {
                first_name: first,
                last_name: last,
                full_name: fullName,
                date_of_birth: dateOfBirth.value,
                gender: gender.value,
                phone: phone.value.trim() || null,
                email: email.value.trim() || null,
                address: address.value.trim() || null,
                emergency_contact: emergencyContact.value.trim() || null,
                blood_group: bloodGroup.value || null,
                registration_date: registrationDate.value || getLocalDate()
            };

            // UPDATE

            if (recordId) {
                const { error } = await supabase
                    .from("patients")
                    .update(payload)
                    .eq("id", recordId);

                if (error) throw error;

                alert("Patient updated successfully.");
            }

            // INSERT

            else {
                payload.patient_number = generatePatientNumber();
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
            console.error("Patient save error:", error);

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

    // =========================
    // PATIENT NUMBER
    // =========================

    function generatePatientNumber() {
        const randomPart = Math.floor(1000 + Math.random() * 9000);

        return `CC-${Date.now()}-${randomPart}`;
    }

    // =========================
    // SEARCH AND FILTER
    // =========================

    if (patientSearch) {
        patientSearch.addEventListener("input", filterPatients);
    }

    if (genderFilter) {
        genderFilter.addEventListener("change", filterPatients);
    }

    function filterPatients() {
        const searchTerm = patientSearch?.value.toLowerCase().trim() || "";
        const selectedGender = genderFilter?.value || "";

        const filteredPatients = patients.filter(patient => {
            const name = (patient.full_name ||
                `${patient.first_name || ""} ${patient.last_name || ""}`)
                .toLowerCase();

            const number = (patient.patient_number || "").toLowerCase();
            const patientPhone = (patient.phone || "").toLowerCase();
            const patientEmail = (patient.email || "").toLowerCase();

            const matchesSearch =
                name.includes(searchTerm) ||
                number.includes(searchTerm) ||
                patientPhone.includes(searchTerm) ||
                patientEmail.includes(searchTerm);

            const matchesGender =
                !selectedGender ||
                patient.gender === selectedGender;

            return matchesSearch && matchesGender;
        });

        renderPatients(filteredPatients);
    }

    // =========================
    // STATISTICS
    // =========================

    function updateStatistics(list) {
        const today = getLocalDate();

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
                    (p.registration_date || p.created_at?.substring(0, 10))
                    === today
                ).length;
        }
    }

    // =========================
    // EXPORT CSV
    // =========================

    if (exportPatients) {
        exportPatients.addEventListener("click", exportCSV);
    }

    function exportCSV() {
        if (!patients.length) {
            alert("No patients available to export.");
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

        const csvContent = [headers, ...rows]
            .map(row =>
                row.map(value =>
                    `"${String(value ?? "").replace(/"/g, '""')}"`
                ).join(",")
            )
            .join("\r\n");

        const blob = new Blob([csvContent], {
            type: "text/csv;charset=utf-8;"
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "ClinicCare_Patient_Register.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    // =========================
    // HTML ESCAPING
    // =========================

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // =========================
    // INITIALIZE
    // =========================

    resetForm();
    loadPatients();

});
