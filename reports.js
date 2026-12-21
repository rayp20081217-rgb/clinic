document.addEventListener("DOMContentLoaded", async () => {
"use strict";

// ==========================================
// 1. SUPABASE CONNECTION
// ==========================================

const supabase = window.clinicCareSupabase;

if (!supabase) {
    console.error("ClinicCare Supabase client is missing.");
    alert("Database connection failed. Check supabase-client.js.");
    return;
}

// ==========================================
// 2. DOM ELEMENT HELPER
// ==========================================

const getElement = id => document.getElementById(id);

// ==========================================
// 3. REPORT DATA STORAGE
// ==========================================

let reportData = {
    patients: [],
    appointments: [],
    medicines: [],
    laboratory: [],
    invoices: [],
    payments: []
};

let currentUser = null;

// ==========================================
// 4. CURRENCY FORMATTER
// ==========================================

function formatCurrency(amount) {
    return new Intl.NumberFormat("en-UG", {
        style: "currency",
        currency: "UGX",
        maximumFractionDigits: 0
    }).format(Number(amount) || 0);
}

// ==========================================
// 5. SAFE HTML HELPER
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

// ==========================================
// 6. REPORT MESSAGE
// ==========================================

function showReportMessage(message, isError = false) {
    const element = getElement("reportMessage");

    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? "#b42318" : "#146c43";
}

// ==========================================
// 7. DATE HELPERS
// ==========================================

function getToday() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function initializeDateFilters() {
    const today = getToday();

    getElement("reportStartDate").value = today;
    getElement("reportEndDate").value = today;
}

function getReportDateRange() {
    const startDate = getElement("reportStartDate").value;
    const endDate = getElement("reportEndDate").value;

    if (!startDate || !endDate) {
        throw new Error("Please select both report dates.");
    }

    if (startDate > endDate) {
        throw new Error(
            "The start date cannot be after the end date."
        );
    }

    return {
        start: `${startDate}T00:00:00`,
        end: `${endDate}T23:59:59.999`,
        startDate,
        endDate
    };
}

// ==========================================
// 8. DATE FILTERING
// ==========================================

function isWithinDateRange(value, range) {
    if (!value) return false;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return false;
    }

    const start = new Date(range.start);
    const end = new Date(range.end);

    return date >= start && date <= end;
}

// ==========================================
// 9. AUTHENTICATION
// ==========================================

async function initializeUser() {
    try {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
            window.location.href = "index.html";
            return false;
        }

        const { data: staff, error: staffError } = await supabase
            .from("staff")
            .select("id, full_name, role, is_active")
            .eq("id", data.user.id)
            .maybeSingle();

        if (staffError) {
            throw staffError;
        }

        if (!staff || !staff.is_active) {
            alert("Your staff account is inactive or not registered.");

            await supabase.auth.signOut();

            window.location.href = "index.html";
            return false;
        }

        currentUser = staff;

        const nameElement = getElement("sidebarUserName");
        const roleElement = getElement("sidebarUserRole");

        if (nameElement) {
            nameElement.textContent =
                staff.full_name || "Staff";
        }

        if (roleElement) {
            roleElement.textContent =
                staff.role.charAt(0).toUpperCase() +
                staff.role.slice(1);
        }

        return true;

    } catch (error) {
        console.error("Reports authentication error:", error);

        showReportMessage(
            "Unable to verify your account: " + error.message,
            true
        );

        return false;
    }
}

// ==========================================
// PART 2 CONTINUES BELOW
// ==========================================
    // ==========================================
// 10. LOAD REPORT DATA
// ==========================================

async function loadReportData() {
    showReportMessage("Loading clinic report data...");

    try {
        const [
            patientsResult,
            appointmentsResult,
            medicinesResult,
            laboratoryResult,
            invoicesResult,
            paymentsResult
        ] = await Promise.all([
            supabase.from("patients").select("*"),
            supabase.from("appointments").select("*"),
            supabase.from("medicines").select("*"),
            supabase.from("lab_tests").select("*"),
            supabase.from("billing_invoices").select("*"),
            supabase.from("billing_payments").select("*")
        ]);

        const results = [
            patientsResult,
            appointmentsResult,
            medicinesResult,
            laboratoryResult,
            invoicesResult,
            paymentsResult
        ];

        const failed = results.find(result => result.error);

        if (failed) {
            throw failed.error;
        }

        reportData.patients = patientsResult.data || [];
        reportData.appointments = appointmentsResult.data || [];
        reportData.medicines = medicinesResult.data || [];
        reportData.laboratory = laboratoryResult.data || [];
        reportData.invoices = invoicesResult.data || [];
        reportData.payments = paymentsResult.data || [];

        showReportMessage("Report data loaded successfully.");

    } catch (error) {
        console.error("Report data loading error:", error);

        showReportMessage(
            "Unable to load reports: " + error.message,
            true
        );

        throw error;
    }
}


// ==========================================
// 11. FILTER DATA BY DATE
// ==========================================

function filterByDate(records, dateField, range) {
    return records.filter(record =>
        isWithinDateRange(record[dateField], range)
    );
}


// ==========================================
// 12. GET PATIENT NAME
// ==========================================

function getPatientName(patientId) {
    const patient = reportData.patients.find(
        item => String(item.id) === String(patientId)
    );

    return patient?.full_name || "Unknown patient";
}


// ==========================================
// 13. GENERATE REPORT STATISTICS
// ==========================================

function updateReportStatistics(data) {
    getElement("reportTotalPatients").textContent =
        data.patients.length;

    getElement("reportTotalAppointments").textContent =
        data.appointments.length;

    getElement("reportTotalLabTests").textContent =
        data.laboratory.length;

    getElement("reportTotalMedicines").textContent =
        reportData.medicines.length;

    getElement("reportTotalInvoices").textContent =
        data.invoices.length;

    const totalPayments = data.payments.reduce(
        (total, payment) =>
            total + Number(payment.amount || 0),
        0
    );

    getElement("reportTotalPayments").textContent =
        formatCurrency(totalPayments);
}


// ==========================================
// 14. OVERVIEW REPORT
// ==========================================

function renderOverview(data) {
    const body = getElement("overviewTableBody");

    const rows = [
        {
            category: "Patients",
            total: data.patients.length,
            description: "Patients registered during the selected period."
        },
        {
            category: "Appointments",
            total: data.appointments.length,
            description: "Appointments scheduled during the selected period."
        },
        {
            category: "Pharmacy",
            total: reportData.medicines.length,
            description: "Current medicine records in the inventory."
        },
        {
            category: "Laboratory",
            total: data.laboratory.length,
            description: "Laboratory tests requested during the selected period."
        },
        {
            category: "Invoices",
            total: data.invoices.length,
            description: "Invoices issued during the selected period."
        },
        {
            category: "Payments",
            total: data.payments.length,
            description: "Payments recorded during the selected period."
        }
    ];

    body.innerHTML = rows.map(row => `
        <tr>
            <td>${escapeHTML(row.category)}</td>
            <td>${row.total}</td>
            <td>${escapeHTML(row.description)}</td>
        </tr>
    `).join("");
}


// ==========================================
// 15. PATIENT REPORT
// ==========================================

function renderPatientsReport(data) {
    const body = getElement("patientsReportBody");

    if (!data.patients.length) {
        body.innerHTML = `
            <tr>
                <td colspan="4" class="empty-report">
                    No patient records found for this period.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = data.patients.map(patient => `
        <tr>
            <td>${escapeHTML(patient.patient_number || "—")}</td>
            <td>${escapeHTML(patient.full_name || "—")}</td>
            <td>${escapeHTML(patient.gender || "—")}</td>
            <td>
                ${escapeHTML(
                    patient.created_at
                        ? new Date(patient.created_at).toLocaleDateString()
                        : "—"
                )}
            </td>
        </tr>
    `).join("");
}


// ==========================================
// 16. APPOINTMENT REPORT
// ==========================================

function renderAppointmentsReport(data) {
    const body = getElement("appointmentsReportBody");

    if (!data.appointments.length) {
        body.innerHTML = `
            <tr>
                <td colspan="5" class="empty-report">
                    No appointments found for this period.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = data.appointments.map(appointment => `
        <tr>
            <td>
                ${escapeHTML(getPatientName(appointment.patient_id))}
            </td>

            <td>
                ${escapeHTML(appointment.appointment_date || "—")}
            </td>

            <td>
                ${escapeHTML(appointment.appointment_time || "—")}
            </td>

            <td>
                ${escapeHTML(appointment.reason || "—")}
            </td>

            <td>
                ${escapeHTML(appointment.status || "—")}
            </td>
        </tr>
    `).join("");
}


// ==========================================
// 17. PHARMACY REPORT
// ==========================================

function renderPharmacyReport() {
    const body = getElement("pharmacyReportBody");

    if (!reportData.medicines.length) {
        body.innerHTML = `
            <tr>
                <td colspan="6" class="empty-report">
                    No medicine records found.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = reportData.medicines.map(medicine => `
        <tr>
            <td>${escapeHTML(medicine.medicine_code || "—")}</td>
            <td>${escapeHTML(medicine.medicine_name || "—")}</td>
            <td>${escapeHTML(medicine.category || "—")}</td>
            <td>${Number(medicine.quantity) || 0}</td>
            <td>${Number(medicine.reorder_level) || 0}</td>
            <td>${escapeHTML(medicine.expiry_date || "—")}</td>
        </tr>
    `).join("");
}


// ==========================================
// 18. LABORATORY REPORT
// ==========================================

function renderLaboratoryReport(data) {
    const body = getElement("laboratoryReportBody");

    if (!data.laboratory.length) {
        body.innerHTML = `
            <tr>
                <td colspan="5" class="empty-report">
                    No laboratory records found for this period.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = data.laboratory.map(test => `
        <tr>
            <td>
                ${escapeHTML(getPatientName(test.patient_id))}
            </td>

            <td>${escapeHTML(test.test_name || "—")}</td>

            <td>${escapeHTML(test.category || "—")}</td>

            <td>${escapeHTML(test.request_date || "—")}</td>

            <td>${escapeHTML(test.status || "—")}</td>
        </tr>
    `).join("");
}


// ==========================================
// 19. BILLING REPORT
// ==========================================

function renderBillingReport(data) {
    const body = getElement("billingReportBody");

    if (!data.invoices.length) {
        body.innerHTML = `
            <tr>
                <td colspan="5" class="empty-report">
                    No invoices found for this period.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = data.invoices.map(invoice => `
        <tr>
            <td>${escapeHTML(invoice.invoice_number || "—")}</td>

            <td>
                ${escapeHTML(getPatientName(invoice.patient_id))}
            </td>

            <td>${escapeHTML(invoice.invoice_date || "—")}</td>

            <td>
                ${escapeHTML(
                    formatCurrency(
                        invoice.grand_total ??
                        invoice.total_amount ??
                        0
                    )
                )}
            </td>

            <td>${escapeHTML(invoice.status || "—")}</td>
        </tr>
    `).join("");
}


// ==========================================
// 20. PREPARE FILTERED REPORTS
// ==========================================

async function generateReport() {
    try {
        const range = getReportDateRange();

        const category = getElement("reportType").value;

        const dateFilteredData = {
            patients: filterByDate(
                reportData.patients,
                "created_at",
                range
            ),

            appointments: filterByDate(
                reportData.appointments,
                "appointment_date",
                range
            ),

            medicines: reportData.medicines,

            laboratory: filterByDate(
                reportData.laboratory,
                "request_date",
                range
            ),

            invoices: filterByDate(
                reportData.invoices,
                "invoice_date",
                range
            ),

            payments: filterByDate(
                reportData.payments,
                "payment_date",
                range
            )
        };

        updateReportStatistics(dateFilteredData);

        renderOverview(dateFilteredData);
        renderPatientsReport(dateFilteredData);
        renderAppointmentsReport(dateFilteredData);
        renderPharmacyReport();
        renderLaboratoryReport(dateFilteredData);
        renderBillingReport(dateFilteredData);

        document.querySelectorAll("[data-report-tab]").forEach(tab => {
            const tabCategory = tab.dataset.reportTab;

            tab.hidden =
                category !== "all" &&
                category !== tabCategory &&
                tabCategory !== "overview";
        });

        document.querySelectorAll(".report-panel").forEach(panel => {
            const shouldShow =
                category === "all" ||
                panel.id === category ||
                panel.id === "overview";

            panel.classList.toggle("active", shouldShow);
        });

        document.querySelectorAll("[data-report-tab]").forEach(tab => {
            tab.classList.toggle(
                "active",
                tab.dataset.reportTab === "overview"
            );
        });

        showReportMessage(
            `Reports generated for ${range.startDate} to ${range.endDate}.`
        );

    } catch (error) {
        console.error("Report generation error:", error);

        showReportMessage(error.message, true);
    }
}

// PART 3 CONTINUES BELOW
    // ==========================================
// 21. CSV VALUE FORMATTER
// ==========================================

function csvEscape(value) {
    const text = String(value ?? "");

    return `"${text.replace(/"/g, '""')}"`;
}


// ==========================================
// 22. EXPORT TABLE TO CSV
// ==========================================

function exportTableToCSV(tableId, fileName) {
    const table = getElement(tableId);

    if (!table) {
        showReportMessage("Report table not found.", true);
        return;
    }

    const rows = Array.from(table.querySelectorAll("tr"));

    const csvContent = rows.map(row => {
        const cells = Array.from(
            row.querySelectorAll("th, td")
        );

        return cells.map(cell => {
            return csvEscape(cell.innerText.trim());
        }).join(",");
    }).join("\n");

    const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showReportMessage("CSV report exported successfully.");
}


// ==========================================
// 23. PRINT REPORTS
// ==========================================

function printReport() {
    window.print();
}


// ==========================================
// 24. REPORT TAB NAVIGATION
// ==========================================

function initializeReportTabs() {
    document.querySelectorAll("[data-report-tab]").forEach(tab => {
        tab.addEventListener("click", () => {
            const target = tab.dataset.reportTab;

            document.querySelectorAll("[data-report-tab]").forEach(item => {
                item.classList.remove("active");
            });

            document.querySelectorAll(".report-panel").forEach(panel => {
                panel.classList.remove("active");
            });

            tab.classList.add("active");

            const panel = getElement(target);

            if (panel) {
                panel.classList.add("active");
            }
        });
    });
}


// ==========================================
// 25. REPORT BUTTON EVENTS
// ==========================================

function initializeReportButtons() {

    // Generate report
    getElement("generateReport").addEventListener(
        "click",
        generateReport
    );

    // Overview
    getElement("exportOverview").addEventListener(
        "click",
        () => exportTableToCSV(
            "overviewTableBody",
            "ClinicCare-Overview-Report.csv"
        )
    );

    getElement("printOverview").addEventListener(
        "click",
        printReport
    );

    // Patients
    getElement("exportPatientsReport").addEventListener(
        "click",
        () => exportTableToCSV(
            "patientsReportBody",
            "ClinicCare-Patients-Report.csv"
        )
    );

    getElement("printPatientsReport").addEventListener(
        "click",
        printReport
    );

    // Appointments
    getElement("exportAppointmentsReport").addEventListener(
        "click",
        () => exportTableToCSV(
            "appointmentsReportBody",
            "ClinicCare-Appointments-Report.csv"
        )
    );

    getElement("printAppointmentsReport").addEventListener(
        "click",
        printReport
    );

    // Pharmacy
    getElement("exportPharmacyReport").addEventListener(
        "click",
        () => exportTableToCSV(
            "pharmacyReportBody",
            "ClinicCare-Pharmacy-Report.csv"
        )
    );

    getElement("printPharmacyReport").addEventListener(
        "click",
        printReport
    );

    // Laboratory
    getElement("exportLaboratoryReport").addEventListener(
        "click",
        () => exportTableToCSV(
            "laboratoryReportBody",
            "ClinicCare-Laboratory-Report.csv"
        )
    );

    getElement("printLaboratoryReport").addEventListener(
        "click",
        printReport
    );

    // Billing
    getElement("exportBillingReport").addEventListener(
        "click",
        () => exportTableToCSV(
            "billingReportBody",
            "ClinicCare-Billing-Report.csv"
        )
    );

    getElement("printBillingReport").addEventListener(
        "click",
        printReport
    );
}


// ==========================================
// 26. INITIALIZE REPORTS MODULE
// ==========================================

async function initializeReports() {
    try {
        const authenticated = await initializeUser();

        if (!authenticated) {
            return;
        }

        initializeDateFilters();

        initializeReportTabs();

        initializeReportButtons();

        await loadReportData();

        await generateReport();

        console.log(
            "ClinicCare Reports & Analytics loaded successfully."
        );

    } catch (error) {
        console.error(
            "Reports module initialization failed:",
            error
        );

        showReportMessage(
            "Reports could not be initialized: " + error.message,
            true
        );
    }
}

await initializeReports();

});
