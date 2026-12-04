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

    const scheduleDate =
        document.getElementById("scheduleDate");

    const dailyScheduleBody =
        document.getElementById("dailyScheduleBody");

    const appointmentRecordId =
        document.getElementById("appointmentRecordId");

    const appointmentFormTitle =
        document.getElementById("appointmentFormTitle");

    const appointmentDate =
        document.getElementById("appointmentDate");

    const appointmentTime =
        document.getElementById("appointmentTime");

    const appointmentReason =
        document.getElementById("appointmentReason");

    const appointmentStatus =
        document.getElementById("appointmentStatus");

    const appointmentNotes =
        document.getElementById("appointmentNotes");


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
        dailyScheduleBody,
        appointmentRecordId,
        appointmentFormTitle,
        appointmentDate,
        appointmentTime,
        appointmentReason,
        appointmentStatus,
        appointmentNotes
    ];

    if (requiredElements.some(element => !element)) {

        console.error("Missing appointment HTML elements.");

        alert(
            "Some appointment page elements are missing. " +
            "Please check appointments.html."
        );

        return;
    }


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

        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            date.getDate()
        ).padStart(2, "0");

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
                <option value="">
                    No registered patients found
                </option>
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
            .order("appointment_date", {
                ascending: false
            })
            .order("appointment_time", {
                ascending: true
            });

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

        const statusFilter =
            appointmentStatusFilter.value;

        const dateFilter =
            appointmentDateFilter.value;


        const filteredAppointments = appointments.filter(
            appointment => {

                const patient = patients.find(
                    item =>
                        String(item.id) ===
                        String(appointment.patient_id)
                );

                const patientName =
                    getPatientName(patient).toLowerCase();

                const reason =
                    (appointment.reason || "").toLowerCase();

                const matchesSearch =
                    patientName.includes(search) ||
                    reason.includes(search);

                const matchesStatus =
                    !statusFilter ||
                    appointment.status === statusFilter;

                const matchesDate =
                    !dateFilter ||
                    appointment.appointment_date === dateFilter;

                return (
                    matchesSearch &&
                    matchesStatus &&
                    matchesDate
                );

            }
        );


        if (filteredAppointments.length === 0) {

            appointmentTableBody.innerHTML = `
                <tr>
                    <td colspan="6"
                        style="text-align:center;padding:25px;">
                        No appointments found.
                    </td>
                </tr>
            `;

            return;

        }


        appointmentTableBody.innerHTML =
            filteredAppointments.map(appointment => {

                const patient = patients.find(
                    item =>
                        String(item.id) ===
                        String(appointment.patient_id)
                );

                const patientName =
                    getPatientName(patient);

                const statusStyles = {

                    Scheduled:
                        "background:#fff4df;color:#a66a00;",

                    Confirmed:
                        "background:#eaf5ef;color:#146c43;",

                    Completed:
                        "background:#e8f0ff;color:#2456a6;",

                    Cancelled:
                        "background:#fdeaea;color:#c0392b;"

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
                            ${escapeHTML(
                                appointment.appointment_date
                            )}
                        </td>

                        <td>
                            ${escapeHTML(
                                appointment.appointment_time
                            )}
                        </td>

                        <td>
                            ${escapeHTML(appointment.reason)}
                        </td>

                        <td>
                            <span
                                class="tag"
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
