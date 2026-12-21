// ============================================
// CLINICCARE DASHBOARD
// PROFILE, LOGOUT AND CORE FUNCTIONS
// ============================================

document.addEventListener("DOMContentLoaded", () => {

    "use strict";

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("ClinicCare Supabase connection missing.");
        return;
    }

    // ============================================
    // 1. DASHBOARD ELEMENTS
    // ============================================

    const elements = {
        staffName: document.getElementById("staffName"),
        staffRole: document.getElementById("staffRole"),
        staffAvatar: document.getElementById("staffAvatar"),
        topAvatar: document.getElementById("topAvatar"),

        totalPatients: document.getElementById("totalPatients"),
        totalAppointments: document.getElementById("totalAppointments"),
        totalStock: document.getElementById("totalStock"),
        totalPayments: document.getElementById("totalPayments"),

        logoutBtn: document.getElementById("logoutBtn"),

        notificationButton: document.getElementById("notificationButton"),
        notificationPanel: document.getElementById("notificationPanel"),
        notificationCount: document.getElementById("notificationCount"),
        notificationList: document.getElementById("notificationList"),
        closeNotifications: document.getElementById("closeNotifications"),
        markAllRead: document.getElementById("markAllNotificationsRead")
    };

    let currentStaffId = null;
    let notifications = [];

    // ============================================
    // 2. GENERAL HELPERS
    // ============================================

    function formatNumber(value) {
        return Number(value || 0).toLocaleString("en-UG");
    }

    function formatCurrency(value) {
        return Number(value || 0).toLocaleString("en-UG", {
            style: "currency",
            currency: "UGX",
            maximumFractionDigits: 0
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function setText(element, value) {
        if (element) {
            element.textContent = value;
        }
    }

    function showDashboardError(message) {
        console.error("ClinicCare Dashboard:", message);
    }

    // ============================================
    // 3. STAFF PROFILE
    // ============================================

    function initializeStaffProfile(staff) {

        if (!staff) return;

        currentStaffId = staff.id || null;

        const name = staff.full_name || "Staff Member";
        const role = staff.role || "Staff";

        const initials = name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word[0])
            .join("")
            .toUpperCase();

        setText(elements.staffName, name);

        setText(
            elements.staffRole,
            role.replace(/_/g, " ")
        );

        setText(elements.staffAvatar, initials);
        setText(elements.topAvatar, initials);
    }

    document.addEventListener(
        "clinicCareAuthenticated",
        event => {
            initializeStaffProfile(event.detail);
            initializeDashboard();
        }
    );

    // ============================================
    // 4. LOGOUT SYSTEM
    // ============================================

    if (elements.logoutBtn) {

        elements.logoutBtn.addEventListener("click", async () => {

            elements.logoutBtn.disabled = true;
            elements.logoutBtn.textContent = "Signing out...";

            try {

                const { error } = await supabase.auth.signOut();

                if (error) throw error;

                window.location.replace("index.html");

            } catch (error) {

                showDashboardError(error.message);

                alert("Sign out failed. Please try again.");

                elements.logoutBtn.disabled = false;
                elements.logoutBtn.textContent = "↪ Sign out";
            }

        });

    }

    // ============================================
    // 5. DASHBOARD INITIALIZATION
    // ============================================

    async function initializeDashboard() {

        console.log("ClinicCare Dashboard initialized.");

        await loadDashboardStatistics();

        // Notifications will be initialized in Part 3.

    }

    // ============================================
    // PART 2 WILL CONTINUE HERE
    // ============================================
    // ============================================
// 6. LOAD DASHBOARD STATISTICS
// ============================================

async function loadDashboardStatistics() {

    try {

        // Show loading indicators
        setText(elements.totalPatients, "...");
        setText(elements.totalAppointments, "...");
        setText(elements.totalStock, "...");
        setText(elements.totalPayments, "...");

        // Fetch all dashboard data simultaneously
        const [
            patientsResult,
            appointmentsResult,
            medicinesResult,
            paymentsResult
        ] = await Promise.all([

            supabase
                .from("patients")
                .select("id", { count: "exact", head: true }),

            supabase
                .from("appointments")
                .select("id", { count: "exact", head: true }),

            supabase
                .from("medicines")
                .select("quantity"),

            supabase
                .from("billing_payments")
                .select("amount")

        ]);

        // Check database errors
        if (patientsResult.error) {
            throw new Error(
                "Patients: " + patientsResult.error.message
            );
        }

        if (appointmentsResult.error) {
            throw new Error(
                "Appointments: " + appointmentsResult.error.message
            );
        }

        if (medicinesResult.error) {
            throw new Error(
                "Medicines: " + medicinesResult.error.message
            );
        }

        if (paymentsResult.error) {
            throw new Error(
                "Payments: " + paymentsResult.error.message
            );
        }

        // ====================================
        // TOTAL PATIENTS
        // ====================================

        const totalPatients =
            patientsResult.count || 0;

        setText(
            elements.totalPatients,
            formatNumber(totalPatients)
        );

        // ====================================
        // TOTAL APPOINTMENTS
        // ====================================

        const totalAppointments =
            appointmentsResult.count || 0;

        setText(
            elements.totalAppointments,
            formatNumber(totalAppointments)
        );

        // ====================================
        // TOTAL MEDICINE STOCK
        // ====================================

        const medicines = medicinesResult.data || [];

        const totalStock = medicines.reduce(
            (total, medicine) => {
                return total + Number(medicine.quantity || 0);
            },
            0
        );

        setText(
            elements.totalStock,
            formatNumber(totalStock)
        );

        // ====================================
        // TOTAL PAYMENTS RECEIVED
        // ====================================

        const payments = paymentsResult.data || [];

        const totalPayments = payments.reduce(
            (total, payment) => {
                return total + Number(payment.amount || 0);
            },
            0
        );

        setText(
            elements.totalPayments,
            formatCurrency(totalPayments)
        );

        console.log("Dashboard statistics loaded successfully.");

    } catch (error) {

        console.error(
            "Dashboard statistics error:",
            error
        );

        setText(elements.totalPatients, "Error");
        setText(elements.totalAppointments, "Error");
        setText(elements.totalStock, "Error");
        setText(elements.totalPayments, "Error");

    }

}

// ============================================
// PART 3 WILL CONTINUE HERE
// ============================================
    // ============================================
// 7. NOTIFICATION STORAGE
// ============================================

function getReadNotifications() {

    try {

        const key = "clinicCareReadNotifications_" +
            (currentStaffId || "staff");

        return JSON.parse(
            localStorage.getItem(key) || "[]"
        );

    } catch (error) {

        console.error("Notification storage error:", error);
        return [];

    }

}

function saveReadNotifications(ids) {

    const key = "clinicCareReadNotifications_" +
        (currentStaffId || "staff");

    try {

        localStorage.setItem(key, JSON.stringify(ids));

    } catch (error) {

        console.error("Could not save notifications:", error);

    }

}

// ============================================
// 8. NOTIFICATION HELPERS
// ============================================

function addNotification(id, title, message, icon) {

    notifications.push({
        id: String(id),
        title,
        message,
        icon
    });

}

function formatNotificationDate(value) {

    if (!value) return "Date unavailable";

    const date = new Date(value + "T00:00:00");

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("en-UG", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

}

function getTodayString() {

    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;

}

// ============================================
// 9. LOAD NOTIFICATIONS FROM SUPABASE
// ============================================

async function loadNotifications() {

    notifications = [];

    if (!currentStaffId) {
        renderNotifications();
        return;
    }

    try {

        const [
            appointmentsResult,
            medicinesResult,
            laboratoryResult,
            invoicesResult
        ] = await Promise.all([

            supabase
                .from("appointments")
                .select("id, appointment_date, status"),

            supabase
                .from("medicines")
                .select("id, medicine_name, quantity, reorder_level, expiry_date"),

            supabase
                .from("lab_tests")
                .select("id, test_name, status"),

            supabase
                .from("billing_invoices")
                .select("id, invoice_number, status")

        ]);

        const today = getTodayString();

        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 30);

        const expiryLimit = [
            futureDate.getFullYear(),
            String(futureDate.getMonth() + 1).padStart(2, "0"),
            String(futureDate.getDate()).padStart(2, "0")
        ].join("-");

        // ====================================
        // UPCOMING APPOINTMENTS
        // ====================================

        if (!appointmentsResult.error) {

            const appointments =
                appointmentsResult.data || [];

            appointments.forEach(appointment => {

                const date = appointment.appointment_date;

                const status = String(
                    appointment.status || ""
                ).toLowerCase();

                if (
                    date &&
                    date >= today &&
                    !["cancelled", "completed"].includes(status)
                ) {

                    addNotification(
                        "appointment_" + appointment.id,
                        "Upcoming appointment",
                        "An appointment is scheduled for " +
                            formatNotificationDate(date) + ".",
                        "▣"
                    );

                }

            });

        } else {

            console.error(
                "Appointment notification error:",
                appointmentsResult.error.message
            );

        }

        // ====================================
        // LOW STOCK MEDICINES
        // ====================================

        if (!medicinesResult.error) {

            const medicines = medicinesResult.data || [];

            medicines.forEach(medicine => {

                const quantity = Number(medicine.quantity || 0);
                const reorderLevel = Number(
                    medicine.reorder_level || 0
                );

                if (quantity <= reorderLevel) {

                    addNotification(
                        "low_stock_" + medicine.id,
                        "Low medicine stock",
                        (medicine.medicine_name || "Medicine") +
                            " has only " + quantity +
                            " units remaining.",
                        "▤"
                    );

                }

                // Medicine expiry warning
                if (
                    medicine.expiry_date &&
                    medicine.expiry_date >= today &&
                    medicine.expiry_date <= expiryLimit
                ) {

                    addNotification(
                        "expiry_" + medicine.id,
                        "Medicine approaching expiry",
                        (medicine.medicine_name || "Medicine") +
                            " expires on " +
                            formatNotificationDate(
                                medicine.expiry_date
                            ) + ".",
                        "⚠"
                    );

                }

            });

        } else {

            console.error(
                "Medicine notification error:",
                medicinesResult.error.message
            );

        }

        // ====================================
        // PENDING LABORATORY TESTS
        // ====================================

        if (!laboratoryResult.error) {

            const tests = laboratoryResult.data || [];

            tests.forEach(test => {

                const status = String(
                    test.status || ""
                ).toLowerCase();

                if (
                    ["pending", "sample collected", "processing"]
                        .includes(status)
                ) {

                    addNotification(
                        "lab_" + test.id,
                        "Laboratory test pending",
                        (test.test_name || "Laboratory test") +
                            " is currently " + status + ".",
                        "⌕"
                    );

                }

            });

        } else {

            console.error(
                "Laboratory notification error:",
                laboratoryResult.error.message
            );

        }

        // ====================================
        // UNPAID INVOICES
        // ====================================

        if (!invoicesResult.error) {

            const invoices = invoicesResult.data || [];

            invoices.forEach(invoice => {

                const status = String(
                    invoice.status || ""
                ).toLowerCase();

                if (
                    ["unpaid", "partially paid"].includes(status)
                ) {

                    addNotification(
                        "invoice_" + invoice.id,
                        "Outstanding invoice",
                        "Invoice " +
                            (invoice.invoice_number || "") +
                            " has status: " + status + ".",
                        "＄"
                    );

                }

            });

        } else {

            console.error(
                "Billing notification error:",
                invoicesResult.error.message
            );

        }

        renderNotifications();

        console.log(
            "ClinicCare notifications loaded:",
            notifications.length
        );

    } catch (error) {

        console.error(
            "Notification loading error:",
            error
        );

        if (elements.notificationList) {

            elements.notificationList.innerHTML =
                '<div class="notification-empty">' +
                'Unable to load notifications.' +
                '</div>';

        }

    }

}

// ============================================
// 10. RENDER NOTIFICATIONS
// ============================================

function renderNotifications() {

    if (!elements.notificationList) return;

    const readIds = getReadNotifications();

    const unreadCount = notifications.filter(item =>
        !readIds.includes(item.id)
    ).length;

    if (elements.notificationCount) {

        elements.notificationCount.textContent =
            unreadCount > 99 ? "99+" : unreadCount;

        elements.notificationCount.hidden =
            unreadCount === 0;

    }

    if (notifications.length === 0) {

        elements.notificationList.innerHTML =
            '<div class="notification-empty">' +
            'You are all caught up. No new notifications.' +
            '</div>';

        return;

    }

    elements.notificationList.innerHTML =
        notifications.map(item => {

            const isRead = readIds.includes(item.id);

            return `
                <div class="notification-item"
                     style="${isRead ? "opacity:.6;" : ""}">

                    <div class="notification-icon">
                        ${escapeHTML(item.icon)}
                    </div>

                    <div>
                        <strong>${escapeHTML(item.title)}</strong>

                        <p>${escapeHTML(item.message)}</p>

                        ${
                            isRead
                            ? '<small>Read</small>'
                            : '<small style="color:var(--green);">New</small>'
                        }
                    </div>

                </div>
            `;

        }).join("");

}

// ============================================
// 11. NOTIFICATION PANEL CONTROLS
// ============================================

if (elements.notificationButton) {

    elements.notificationButton.addEventListener(
        "click",
        () => {

            const isOpen =
                elements.notificationPanel.classList.toggle("open");

            elements.notificationButton.setAttribute(
                "aria-expanded",
                String(isOpen)
            );

        }
    );

}

if (elements.closeNotifications) {

    elements.closeNotifications.addEventListener(
        "click",
        () => {

            elements.notificationPanel.classList.remove("open");

            elements.notificationButton.setAttribute(
                "aria-expanded",
                "false"
            );

        }
    );

}

// ============================================
// 12. MARK ALL AS READ
// ============================================

if (elements.markAllRead) {

    elements.markAllRead.addEventListener("click", () => {

        const allIds = notifications.map(item => item.id);

        saveReadNotifications(allIds);

        renderNotifications();

    });

}

// ============================================
// 13. CLOSE PANEL WHEN CLICKING OUTSIDE
// ============================================

document.addEventListener("click", event => {

    if (
        elements.notificationPanel &&
        elements.notificationButton &&
        !event.target.closest(".notification-wrapper")
    ) {

        elements.notificationPanel.classList.remove("open");

        elements.notificationButton.setAttribute(
            "aria-expanded",
            "false"
        );

    }

});

// ============================================
// 14. CLOSE PANEL WITH ESCAPE KEY
// ============================================

document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        elements.notificationPanel?.classList.remove("open");

        elements.notificationButton?.setAttribute(
            "aria-expanded",
            "false"
        );

    }

});

// ============================================
// 15. FINAL DASHBOARD INITIALIZATION
// ============================================

console.log("ClinicCare Dashboard JavaScript loaded.");

});
