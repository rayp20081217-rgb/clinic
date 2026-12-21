document.addEventListener("DOMContentLoaded", async () => {

    // ==========================================
    // 1. SUPABASE CONNECTION
    // ==========================================

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        alert("Supabase connection failed. Check supabase-client.js.");
        console.error("Supabase client not found.");
        return;
    }

    // ==========================================
    // 2. HTML ELEMENTS
    // ==========================================

    const el = {
        formSection: document.getElementById("appointmentFormSection"),
        form: document.getElementById("appointmentForm"),
        formTitle: document.getElementById("appointmentFormTitle"),
        recordId: document.getElementById("appointmentRecordId"),

        patient: document.getElementById("appointmentPatient"),
        date: document.getElementById("appointmentDate"),
        time: document.getElementById("appointmentTime"),
        reason: document.getElementById("appointmentReason"),
        status: document.getElementById("appointmentStatus"),
        notes: document.getElementById("appointmentNotes"),

        openButton: document.getElementById("openAppointmentForm"),
        closeButton: document.getElementById("closeAppointmentForm"),
        saveButton: document.getElementById("saveAppointment"),
        resetButton: document.getElementById("resetAppointment"),

        search: document.getElementById("appointmentSearch"),
        statusFilter: document.getElementById("appointmentStatusFilter"),
        dateFilter: document.getElementById("appointmentDateFilter"),

        tableBody: document.getElementById("appointmentTableBody"),

        total: document.getElementById("totalAppointments"),
        today: document.getElementById("todayAppointments"),
        upcoming: document.getElementById("upcomingAppointments"),
        completed: document.getElementById("completedAppointments"),

        scheduleDate: document.getElementById("scheduleDate"),
        scheduleBody: document.getElementById("dailyScheduleBody")
    };

    const requiredElements = [
        "formSection",
        "form",
        "recordId",
        "patient",
        "date",
        "time",
        "reason",
        "status",
        "openButton",
        "tableBody"
    ];

    for (const key of requiredElements) {
        if (!el[key]) {
            console.error("Missing HTML element:", key);
            alert("Appointments page is missing an HTML element: " + key);
            return;
        }
    }

    // ==========================================
    // 3. DATA STORAGE
    // ==========================================

    let appointments = [];
    let patients = [];

    // ==========================================
    // 4. HELPER FUNCTIONS
    // ==========================================

    function getLocalDate() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function showMessage(message) {
        alert(message);
    }

    function showForm() {
        el.formSection.hidden = false;
        el.formSection.style.display = "block";

        el.formSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function hideForm() {
        el.formSection.style.display = "none";
        el.formSection.hidden = true;
        resetForm();
    }

    function resetForm() {
        el.form.reset();
        el.recordId.value = "";

        if (el.formTitle) {
            el.formTitle.textContent = "New Appointment";
        }

        if (el.saveButton) {
            el.saveButton.textContent = "Save Appointment";
            el.saveButton.disabled = false;
        }
    }

    function getPatientName(patientId) {
        const patient = patients.find(
            item => String(item.id) === String(patientId)
        );

        return patient ? patient.full_name : "Unknown Patient";
    }

    function formatDate(date) {
        if (!date) return "—";

        return new Date(date + "T00:00:00").toLocaleDateString(
            "en-UG",
            {
                day: "2-digit",
                month: "short",
                year: "numeric"
            }
        );
    }

    function formatTime(time) {
        if (!time) return "—";

        const parts = time.split(":");
        const date = new Date();

        date.setHours(Number(parts[0]), Number(parts[1]), 0, 0);

        return date.toLocaleTimeString("en-UG", {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function getStatusClass(status) {
        return String(status || "")
            .toLowerCase()
            .replace(/\s+/g, "-");
    }

    // ==========================================
    // 5. LOAD PATIENTS
    // ==========================================

    async function loadPatients() {
        const { data, error } = await supabase
            .from("patients")
            .select("id, full_name, patient_number")
            .order("full_name", { ascending: true });

        if (error) {
            console.error("Patient loading error:", error);
            showMessage("Unable to load patients: " + error.message);
            return;
        }

        patients = data || [];

        el.patient.innerHTML =
            '<option value="">Select a patient</option>';

        patients.forEach(patient => {
            const option = document.createElement("option");

            option.value = patient.id;
            option.textContent =
                `${patient.full_name} (${patient.patient_number || "No number"})`;

            el.patient.appendChild(option);
        });
    }

    // ==========================================
    // 6. LOAD APPOINTMENTS
    // ==========================================

    async function loadAppointments() {
        const { data, error } = await supabase
            .from("appointments")
            .select("*")
            .order("appointment_date", { ascending: false })
            .order("appointment_time", { ascending: true });

        if (error) {
            console.error("Appointment loading error:", error);
            showMessage("Unable to load appointments: " + error.message);
            return;
        }

        appointments = data || [];

        renderAppointments();
        renderStatistics();
        renderDailySchedule();
    }

    // ==========================================
    // 7. DISPLAY APPOINTMENTS
    // ==========================================

    function renderAppointments() {
        const searchTerm = el.search
            ? el.search.value.toLowerCase().trim()
            : "";

        const selectedStatus = el.statusFilter
            ? el.statusFilter.value
            : "";

        const selectedDate = el.dateFilter
            ? el.dateFilter.value
            : "";

        const filtered = appointments.filter(appointment => {
            const patientName = getPatientName(
                appointment.patient_id
            ).toLowerCase();

            const reason = String(
                appointment.reason || ""
            ).toLowerCase();

            const matchesSearch =
                patientName.includes(searchTerm) ||
                reason.includes(searchTerm);

            const matchesStatus =
                !selectedStatus ||
                appointment.status === selectedStatus;

            const matchesDate =
                !selectedDate ||
                appointment.appointment_date === selectedDate;

            return matchesSearch && matchesStatus && matchesDate;
        });

        if (filtered.length === 0) {
            el.tableBody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;">
                        No appointments found.
                    </td>
                </tr>
            `;
            return;
        }

        el.tableBody.innerHTML = filtered.map(appointment => `
            <tr>
                <td>${escapeHTML(getPatientName(appointment.patient_id))}</td>

                <td>${escapeHTML(formatDate(appointment.appointment_date))}</td>

                <td>${escapeHTML(formatTime(appointment.appointment_time))}</td>

                <td>${escapeHTML(appointment.reason)}</td>

                <td>
                    <span class="tag ${escapeHTML(getStatusClass(appointment.status))}">
                        ${escapeHTML(appointment.status)}
                    </span>
                </td>

                <td>${escapeHTML(appointment.notes || "—")}</td>

                <td>
                    <button
                        type="button"
                        class="btn btn-primary edit-appointment"
                        data-id="${escapeHTML(appointment.id)}">
                        Edit
                    </button>
                </td>
            </tr>
        `).join("");
    }

    // ==========================================
    // 8. APPOINTMENT STATISTICS
    // ==========================================

    function renderStatistics() {
        const today = getLocalDate();

        const todayAppointments = appointments.filter(
            item => item.appointment_date === today
        );

        const upcomingAppointments = appointments.filter(
            item =>
                item.appointment_date > today &&
                item.status !== "Cancelled" &&
                item.status !== "Completed"
        );

        const completedAppointments = appointments.filter(
            item => item.status === "Completed"
        );

        if (el.total) {
            el.total.textContent = appointments.length;
        }

        if (el.today) {
            el.today.textContent = todayAppointments.length;
        }

        if (el.upcoming) {
            el.upcoming.textContent = upcomingAppointments.length;
        }

        if (el.completed) {
            el.completed.textContent = completedAppointments.length;
        }
    }

    // ==========================================
    // 9. DAILY APPOINTMENT SCHEDULE
    // ==========================================

    function renderDailySchedule() {
        if (!el.scheduleBody) return;

        const selectedDate = el.scheduleDate && el.scheduleDate.value
            ? el.scheduleDate.value
            : getLocalDate();

        const dailyAppointments = appointments
            .filter(item => item.appointment_date === selectedDate)
            .sort((a, b) =>
                a.appointment_time.localeCompare(b.appointment_time)
            );

        if (dailyAppointments.length === 0) {
            el.scheduleBody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align:center;">
                        No appointments scheduled for this date.
                    </td>
                </tr>
            `;
            return;
        }

        el.scheduleBody.innerHTML = dailyAppointments.map(item => `
            <tr>
                <td>${escapeHTML(formatTime(item.appointment_time))}</td>
                <td>${escapeHTML(getPatientName(item.patient_id))}</td>
                <td>${escapeHTML(item.reason)}</td>
                <td>${escapeHTML(item.status)}</td>
                <td>
                    <button
                        type="button"
                        class="btn btn-primary edit-appointment"
                        data-id="${escapeHTML(item.id)}">
                        Edit
                    </button>
                </td>
            </tr>
        `).join("");
    }

    // ==========================================
    // 10. NEW APPOINTMENT
    // ==========================================

    el.openButton.addEventListener("click", () => {
        resetForm();
        showForm();
    });

    // ==========================================
    // 11. CLOSE APPOINTMENT FORM
    // ==========================================

    if (el.closeButton) {
        el.closeButton.addEventListener("click", hideForm);
    }

    if (el.resetButton) {
        el.resetButton.addEventListener("click", resetForm);
    }

    // ==========================================
    // 12. EDIT APPOINTMENT
    // ==========================================

    document.addEventListener("click", event => {
        const editButton = event.target.closest(".edit-appointment");

        if (!editButton) return;

        const appointmentId = editButton.dataset.id;

        const appointment = appointments.find(
            item => String(item.id) === String(appointmentId)
        );

        if (!appointment) {
            showMessage("Appointment record not found.");
            return;
        }

        resetForm();

        el.recordId.value = appointment.id;
        el.patient.value = String(appointment.patient_id);
        el.date.value = appointment.appointment_date;
        el.time.value = appointment.appointment_time;
        el.reason.value = appointment.reason;
        el.status.value = appointment.status;

        if (el.notes) {
            el.notes.value = appointment.notes || "";
        }

        if (el.formTitle) {
            el.formTitle.textContent = "Edit Appointment";
        }

        if (el.saveButton) {
            el.saveButton.textContent = "Update Appointment";
        }

        showForm();
    });

    // ==========================================
    // 13. SAVE OR UPDATE APPOINTMENT
    // ==========================================

    el.form.addEventListener("submit", async event => {
        event.preventDefault();

        const patientId = el.patient.value;
        const appointmentDate = el.date.value;
        const appointmentTime = el.time.value;
        const reason = el.reason.value.trim();
        const status = el.status.value;
        const notes = el.notes ? el.notes.value.trim() : "";

        if (
            !patientId ||
            !appointmentDate ||
            !appointmentTime ||
            !reason ||
            !status
        ) {
            showMessage("Please complete all required fields.");
            return;
        }

        const appointmentData = {
            patient_id: Number(patientId),
            appointment_date: appointmentDate,
            appointment_time: appointmentTime,
            reason,
            status,
            notes
        };

        const appointmentId = el.recordId.value;

        if (el.saveButton) {
            el.saveButton.disabled = true;
            el.saveButton.textContent = appointmentId
                ? "Updating..."
                : "Saving...";
        }

        try {
            let result;

            if (appointmentId) {
                result = await supabase
                    .from("appointments")
                    .update({
                        ...appointmentData,
                        updated_at: new Date().toISOString()
                    })
                    .eq("id", appointmentId);
            } else {
                const {
                    data: { user },
                    error: authError
                } = await supabase.auth.getUser();

                if (authError) throw authError;

                if (!user) {
                    throw new Error("Please sign in again.");
                }

                result = await supabase
                    .from("appointments")
                    .insert([{
                        ...appointmentData,
                        created_by: user.id
                    }]);
            }

            if (result.error) {
                throw result.error;
            }

            showMessage(
                appointmentId
                    ? "Appointment updated successfully."
                    : "Appointment saved successfully."
            );

            hideForm();
            await loadAppointments();

        } catch (error) {
            console.error("Appointment save error:", error);
            showMessage("Unable to save appointment: " + error.message);

        } finally {
            if (el.saveButton) {
                el.saveButton.disabled = false;
                el.saveButton.textContent = el.recordId.value
                    ? "Update Appointment"
                    : "Save Appointment";
            }
        }
    });

    // ==========================================
    // 14. SEARCH AND FILTERS
    // ==========================================

    if (el.search) {
        el.search.addEventListener("input", renderAppointments);
    }

    if (el.statusFilter) {
        el.statusFilter.addEventListener("change", renderAppointments);
    }

    if (el.dateFilter) {
        el.dateFilter.addEventListener("change", renderAppointments);
    }

    if (el.scheduleDate) {
        el.scheduleDate.value = getLocalDate();

        el.scheduleDate.addEventListener(
            "change",
            renderDailySchedule
        );
    }

    // ==========================================
    // 15. INITIALIZE PAGE
    // ==========================================

    hideForm();

    await loadPatients();
    await loadAppointments();

    console.log("ClinicCare appointments initialized successfully.");

});
