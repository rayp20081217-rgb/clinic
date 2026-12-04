alert("Appointments JavaScript is loading!");
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. SUPABASE CONNECTION
    // ==========================================

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("Supabase client not found.");
        alert("Database connection failed. Please refresh.");
        return;
    }


    // ==========================================
    // 2. HTML ELEMENTS
    // ==========================================

    const appointmentForm =
        document.getElementById("appointmentForm");

    const appointmentFormSection =
        document.getElementById("appointmentFormSection");

    const appointmentTableBody =
        document.getElementById("appointmentTableBody");

    const appointmentPatient =
        document.getElementById("appointmentPatient");

    const appointmentSearch =
        document.getElementById("appointmentSearch");

    const appointmentStatusFilter =
        document.getElementById("appointmentStatusFilter");

    const appointmentDateFilter =
        document.getElementById("appointmentDateFilter");

    const openAppointmentForm =
        document.getElementById("openAppointmentForm");

    const closeAppointmentForm =
        document.getElementById("closeAppointmentForm");

    const saveAppointment =
        document.getElementById("saveAppointment");

    const totalAppointments =
        document.getElementById("totalAppointments");

    const todayAppointments =
        document.getElementById("todayAppointments");

    const upcomingAppointments =
        document.getElementById("upcomingAppointments");

    const completedAppointments =
        document.getElementById("completedAppointments");


    // DAILY SCHEDULE ELEMENTS

    const scheduleDate =
        document.getElementById("scheduleDate");

    const dailyScheduleBody =
        document.getElementById("dailyScheduleBody");


    // ==========================================
    // 3. CHECK REQUIRED ELEMENTS
    // ==========================================

    const requiredElements = [
        appointmentForm,
        appointmentFormSection,
        appointmentTableBody,
        appointmentPatient,
        appointmentSearch,
        appointmentStatusFilter,
        appointmentDateFilter,
        openAppointmentForm,
        closeAppointmentForm,
        saveAppointment,
        totalAppointments,
        todayAppointments,
        upcomingAppointments,
        completedAppointments,
        scheduleDate,
        dailyScheduleBody
    ];

    if (requiredElements.some(element => !element)) {

        console.error("One or more required HTML elements are missing.");

        alert("Some appointment page elements are missing. Please check appointments.html.");

        return;

    }


    // Ensure the appointment form starts closed.

    appointmentFormSection.style.display = "none";


    // ==========================================
    // 4. APPLICATION DATA
    // ==========================================

    let patients = [];
    let appointments = [];


    // ==========================================
    // 5. HELPER FUNCTIONS
    // ==========================================

    function escapeHTML(value) {

        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);

    }


    function getToday() {

        const date = new Date();

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;

    }


    function getPatientName(patient) {

        return patient?.full_name || "Unknown Patient";

    }


    function showAppointmentForm() {

        appointmentFormSection.hidden = false;

        appointmentFormSection.style.display = "block";

        appointmentFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    }


    function hideAppointmentForm() {

        appointmentFormSection.style.display = "none";

        appointmentFormSection.hidden = true;

    }


    async function getCurrentUser() {

        const { data, error } = await supabase.auth.getUser();

        if (error) throw error;

        if (!data.user) {
            throw new Error("Please log in again.");
        }

        return data.user;

    }


    // ==========================================
    // 6. LOAD PATIENTS
    // ==========================================

    async function loadPatients() {

        appointmentPatient.innerHTML = `
            <option value="">Loading patients...</option>
        `;

        const { data, error } = await supabase
            .from("patients")
            .select("id, full_name, patient_number")
            .order("full_name", { ascending: true });

        if (error) {

            console.error("Patient loading error:", error);

            appointmentPatient.innerHTML = `
                <option value="">Unable to load patients</option>
            `;

            alert("Could not load patients: " + error.message);

            return false;

        }

        patients = data || [];

        appointmentPatient.innerHTML = `
            <option value="">Select Patient</option>

            ${patients.map(patient => `
                <option value="${escapeHTML(patient.id)}">
                    ${escapeHTML(getPatientName(patient))}
                    — ${escapeHTML(patient.patient_number)}
                </option>
            `).join("")}
        `;

        if (patients.length === 0) {

            appointmentPatient.innerHTML = `
                <option value="">No registered patients found</option>
            `;

        }

        return true;

    }


    // ==========================================
    // 7. LOAD APPOINTMENTS
    // ==========================================

    async function loadAppointments() {

        appointmentTableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align:center;">
                    Loading appointments...
                </td>
            </tr>
        `;

        const { data, error } = await supabase
            .from("appointments")
            .select("*")
            .order("appointment_date", { ascending: false })
            .order("appointment_time", { ascending: true });

        if (error) {

            console.error("Appointment loading error:", error);

            appointmentTableBody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;">
                        Unable to load appointments:
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            dailyScheduleBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align:center;">
                        Unable to load schedule.
                    </td>
                </tr>
            `;

            return false;

        }

        appointments = data || [];

        renderAppointments();

        renderDailySchedule();

        updateStatistics();

        return true;

    }


    // ==========================================
    // 8. DISPLAY APPOINTMENTS
    // ==========================================

    function renderAppointments() {

        const search = appointmentSearch.value
            .trim()
            .toLowerCase();

        const statusFilter = appointmentStatusFilter.value;

        const dateFilter = appointmentDateFilter.value;


        const filteredAppointments = appointments.filter(appointment => {

            const patient = patients.find(
                item => String(item.id) === String(appointment.patient_id)
            );

            const patientName = getPatientName(patient).toLowerCase();

            const reason = (appointment.reason || "").toLowerCase();

            const matchesSearch =
                patientName.includes(search) ||
                reason.includes(search);

            const matchesStatus =
                !statusFilter ||
                appointment.status === statusFilter;

            const matchesDate =
                !dateFilter ||
                appointment.appointment_date === dateFilter;

            return matchesSearch && matchesStatus && matchesDate;

        });


        if (filteredAppointments.length === 0) {

            appointmentTableBody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center;padding:25px;">
                        No appointments found.
                    </td>
                </tr>
            `;

            return;

        }


        appointmentTableBody.innerHTML =
            filteredAppointments.map(appointment => {

                const patient = patients.find(
                    item => String(item.id) === String(appointment.patient_id)
                );

                const patientName = getPatientName(patient);

                const statusStyles = {

                    Scheduled: "background:#fff4df;color:#a66a00;",
                    Confirmed: "background:#eaf5ef;color:#146c43;",
                    Completed: "background:#e8f0ff;color:#2456a6;",
                    Cancelled: "background:#fdeaea;color:#c0392b;"

                };

                const statusStyle =
                    statusStyles[appointment.status] || "";


                return `

                    <tr>

                        <td>
                            <strong>
                                ${escapeHTML(patientName)}
                            </strong>
                        </td>

                        <td>
                            ${escapeHTML(appointment.appointment_date)}
                        </td>

                        <td>
                            ${escapeHTML(appointment.appointment_time)}
                        </td>

                        <td>
                            ${escapeHTML(appointment.reason)}
                        </td>

                        <td>

                            <span class="tag"
                                  style="${statusStyle}">

                                ${escapeHTML(appointment.status)}

                            </span>

                        </td>

                        <td>

                            <button
                                class="btn edit-appointment"
                                data-id="${escapeHTML(appointment.id)}"
                                type="button">

                                Edit

                            </button>

                        </td>

                    </tr>

                `;

            }).join("");

    }


    // ==========================================
    // 9. DAILY APPOINTMENT SCHEDULE
    // ==========================================

    function renderDailySchedule() {

        const selectedDate = scheduleDate.value;

        if (!selectedDate) {

            dailyScheduleBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align:center;">
                        Please select a date.
                    </td>
                </tr>
            `;

            return;

        }


        const dailyAppointments = appointments

            .filter(appointment =>
                appointment.appointment_date === selectedDate
            )

            .sort((a, b) =>
                a.appointment_time.localeCompare(b.appointment_time)
            );


        if (dailyAppointments.length === 0) {

            dailyScheduleBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align:center;padding:25px;">
                        No appointments scheduled for this date.
                    </td>
                </tr>
            `;

            return;

        }


        dailyScheduleBody.innerHTML = dailyAppointments.map(appointment => {

            const patient = patients.find(
                item => String(item.id) === String(appointment.patient_id)
            );

            const patientName = getPatientName(patient);

            const statusStyles = {

                Scheduled: "background:#fff4df;color:#a66a00;",
                Confirmed: "background:#eaf5ef;color:#146c43;",
                Completed: "background:#e8f0ff;color:#2456a6;",
                Cancelled: "background:#fdeaea;color:#c0392b;"

            };

            const statusStyle =
                statusStyles[appointment.status] || "";


            return `

                <tr>

                    <td>
                        <strong>
                            ${escapeHTML(
                                appointment.appointment_time.slice(0, 5)
                            )}
                        </strong>
                    </td>

                    <td>
                        ${escapeHTML(patientName)}
                    </td>

                    <td>
                        ${escapeHTML(appointment.reason)}
                    </td>

                    <td>

                        <span class="tag"
                              style="${statusStyle}">

                            ${escapeHTML(appointment.status)}

                        </span>

                    </td>

                </tr>

            `;

        }).join("");

    }


    // ==========================================
    // 10. UPDATE STATISTICS
    // ==========================================

    function updateStatistics() {

        const today = getToday();

        totalAppointments.textContent = appointments.length;


        todayAppointments.textContent = appointments.filter(
            appointment =>
                appointment.appointment_date === today &&
                appointment.status !== "Cancelled"
        ).length;


        upcomingAppointments.textContent = appointments.filter(
            appointment =>
                appointment.appointment_date >= today &&
                ["Scheduled", "Confirmed"].includes(appointment.status)
        ).length;


        completedAppointments.textContent = appointments.filter(
            appointment =>
                appointment.status === "Completed"
        ).length;

    }


    // ==========================================
    // 11. OPEN NEW APPOINTMENT FORM
    // ==========================================

    openAppointmentForm.addEventListener("click", async () => {

        try {

            const loaded = await loadPatients();

            if (!loaded) return;

            if (patients.length === 0) {

                alert("Register a patient before creating an appointment.");

                return;

            }

            appointmentForm.reset();

            document.getElementById("appointmentRecordId").value = "";

            document.getElementById("appointmentFormTitle").textContent =
                "Schedule Appointment";

            document.getElementById("appointmentStatus").value =
                "Scheduled";

            showAppointmentForm();

        } catch (error) {

            console.error("Opening appointment form failed:", error);

            alert("Unable to open appointment form: " + error.message);

        }

    });


    // ==========================================
    // 12. CLOSE APPOINTMENT FORM
    // ==========================================

    closeAppointmentForm.addEventListener("click", () => {

        hideAppointmentForm();

        appointmentForm.reset();

        document.getElementById("appointmentRecordId").value = "";

    });


    // ==========================================
    // 13. SAVE APPOINTMENT
    // ==========================================

    appointmentForm.addEventListener("submit", async event => {

        event.preventDefault();

        saveAppointment.disabled = true;

        saveAppointment.textContent = "Saving...";

        try {

            const user = await getCurrentUser();

            const recordId =
                document.getElementById("appointmentRecordId").value;

            const patientId = appointmentPatient.value;

            const appointmentDate =
                document.getElementById("appointmentDate").value;

            const appointmentTime =
                document.getElementById("appointmentTime").value;

            const reason =
                document.getElementById("appointmentReason").value.trim();

            const status =
                document.getElementById("appointmentStatus").value;

            const notes =
                document.getElementById("appointmentNotes").value.trim();


            if (
                !patientId ||
                !appointmentDate ||
                !appointmentTime ||
                !reason
            ) {

                throw new Error("Please complete all required fields.");

            }


            if (!patients.some(
                patient => String(patient.id) === String(patientId)
            )) {

                throw new Error("Please select a valid patient.");

            }


            const validStatuses = [
                "Scheduled",
                "Confirmed",
                "Completed",
                "Cancelled"
            ];

            if (!validStatuses.includes(status)) {

                throw new Error("Invalid appointment status.");

            }


            const appointmentData = {

                patient_id: Number(patientId),

                appointment_date: appointmentDate,

                appointment_time: appointmentTime,

                reason: reason,

                status: status,

                notes: notes || null

            };


            let result;


            if (recordId) {

                result = await supabase
                    .from("appointments")
                    .update(appointmentData)
                    .eq("id", recordId);

            } else {

                appointmentData.created_by = user.id;

                result = await supabase
                    .from("appointments")
                    .insert([appointmentData]);

            }


            if (result.error) throw result.error;


            alert(
                recordId
                    ? "Appointment updated successfully!"
                    : "Appointment scheduled successfully!"
            );


            appointmentForm.reset();

            document.getElementById("appointmentRecordId").value = "";

            hideAppointmentForm();

            await loadAppointments();


        } catch (error) {

            console.error("Appointment saving error:", error);

            alert("Unable to save appointment: " + error.message);

        } finally {

            saveAppointment.disabled = false;

            saveAppointment.textContent = "Save Appointment";

        }

    });


    // ==========================================
    // 14. EDIT APPOINTMENT
    // ==========================================

    appointmentTableBody.addEventListener("click", async event => {

        const button = event.target.closest(".edit-appointment");

        if (!button) return;

        const appointment = appointments.find(
            item => String(item.id) === button.dataset.id
        );

        if (!appointment) return;


        const loaded = await loadPatients();

        if (!loaded) return;


        document.getElementById("appointmentRecordId").value =
            appointment.id;

        appointmentPatient.value =
            String(appointment.patient_id);

ElementById("appointmentDate").value =
            appointment.appointment_date;
                document.getElementById("appointmentTime").value =
            appointment.appointment_time;

        document.getElementById("appointmentReason").value =
            appointment.reason;

        document.getElementById("appointmentStatus").value =
            appointment.status;

        document.getElementById("appointmentNotes").value =
            appointment.notes || "";

        document.getElementById("appointmentFormTitle").textContent =
            "Edit Appointment";

        showAppointmentForm();

    });

    // ==========================================
    // 15. SEARCH AND FILTERS
    // ==========================================

    appointmentSearch.addEventListener("input", renderAppointments);

    appointmentStatusFilter.addEventListener("change", renderAppointments);

    appointmentDateFilter.addEventListener("change", renderAppointments);

    scheduleDate.addEventListener("change", renderDailySchedule);

    // ==========================================
    // 16. INITIALIZE PAGE
    // ==========================================

    async function initializeAppointments() {

        scheduleDate.value = getToday();

        const patientsLoaded = await loadPatients();

        if (!patientsLoaded) return;

        await loadAppointments();

    }

    initializeAppointments();

});

  
