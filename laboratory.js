alert("ClinicCare Laboratory JavaScript is loading!");

document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. SUPABASE CONNECTION
    // ==========================================

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("Supabase connection not found.");
        alert("Database connection failed. Check supabase-client.js.");
        return;
    }

    // ==========================================
    // 2. HTML ELEMENTS
    // ==========================================

    const el = {
        totalTests: document.getElementById("totalTests"),
        pendingTests: document.getElementById("pendingTests"),
        processingTests: document.getElementById("processingTests"),
        completedTests: document.getElementById("completedTests"),

        openLabForm: document.getElementById("openLabForm"),
        closeLabForm: document.getElementById("closeLabForm"),
        labFormSection: document.getElementById("labFormSection"),
        labForm: document.getElementById("labForm"),
        labFormTitle: document.getElementById("labFormTitle"),

        labRecordId: document.getElementById("labRecordId"),
        labPatient: document.getElementById("labPatient"),
        labTestName: document.getElementById("labTestName"),
        labCategory: document.getElementById("labCategory"),
        labSampleType: document.getElementById("labSampleType"),
        labStatus: document.getElementById("labStatus"),
        labResult: document.getElementById("labResult"),
        labReferenceRange: document.getElementById("labReferenceRange"),
        labNotes: document.getElementById("labNotes"),

        saveLab: document.getElementById("saveLab"),
        resetLab: document.getElementById("resetLab"),

        labSearch: document.getElementById("labSearch"),
        labStatusFilter: document.getElementById("labStatusFilter"),
        labTableBody: document.getElementById("labTableBody")
    };

    // ==========================================
    // 3. CHECK REQUIRED ELEMENTS
    // ==========================================

    const required = [
        "openLabForm",
        "closeLabForm",
        "labFormSection",
        "labForm",
        "labPatient",
        "labTestName",
        "labCategory",
        "labStatus",
        "saveLab",
        "labTableBody"
    ];

    for (const name of required) {
        if (!el[name]) {
            console.error("Missing HTML element:", name);
            alert("Laboratory HTML is missing: " + name);
            return;
        }
    }

    // ==========================================
    // 4. DATA
    // ==========================================

    let patients = [];
    let labTests = [];

    // ==========================================
    // 5. HELPER FUNCTIONS
    // ==========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function formatDate(value) {
        if (!value) return "Not recorded";

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? "Not recorded"
            : date.toLocaleDateString();
    }

    function formatDateTime(value) {
        if (!value) return "Not recorded";

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? "Not recorded"
            : date.toLocaleString();
    }

    function getPatient(patientId) {
        return patients.find(
            patient => String(patient.id) === String(patientId)
        );
    }

    function showForm() {
        el.labFormSection.style.display = "block";

        el.labFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function hideForm() {
        el.labFormSection.style.display = "none";
        el.labForm.reset();

        el.labRecordId.value = "";

        if (el.labFormTitle) {
            el.labFormTitle.textContent = "New Laboratory Test";
        }

        el.saveLab.disabled = false;
        el.saveLab.textContent = "Save Test";
    }

    function statusClass(status) {
        const classes = {
            "Pending": "warning",
            "Sample Collected": "info",
            "Processing": "info",
            "Completed": "success",
            "Cancelled": "danger"
        };

        return classes[status] || "secondary";
    }

    // ==========================================
    // 6. LOAD PATIENTS
    // ==========================================

    async function loadPatients() {

        const { data, error } = await supabase
            .from("patients")
            .select("id, full_name, patient_number")
            .order("full_name", { ascending: true });

        if (error) {
            console.error("Patient loading error:", error);
            alert("Unable to load patients: " + error.message);
            return;
        }

        patients = data || [];

        el.labPatient.innerHTML = `
            <option value="">Select Patient</option>
            ${patients.map(patient => `
                <option value="${escapeHTML(patient.id)}">
                    ${escapeHTML(patient.full_name)}
                    (${escapeHTML(patient.patient_number || "No number")})
                </option>
            `).join("")}
        `;
    }

    // ==========================================
    // 7. LOAD LABORATORY RECORDS
    // ==========================================

    async function loadLabTests() {

        el.labTableBody.innerHTML = `
            <tr>
                <td colspan="7">Loading laboratory records...</td>
            </tr>
        `;

        const { data, error } = await supabase
            .from("lab_tests")
            .select("*")
            .order("request_date", { ascending: false });

        if (error) {
            console.error("Laboratory loading error:", error);

            el.labTableBody.innerHTML = `
                <tr>
                    <td colspan="7">Unable to load laboratory records.</td>
                </tr>
            `;

            return;
        }

        labTests = data || [];

        updateStatistics();
        renderLabTests();
    }

    // ==========================================
    // 8. STATISTICS
    // ==========================================

    function updateStatistics() {

        const total = labTests.length;

        const pending = labTests.filter(
            test => test.status === "Pending"
        ).length;

        const processing = labTests.filter(
            test =>
                test.status === "Processing" ||
                test.status === "Sample Collected"
        ).length;

        const completed = labTests.filter(
            test => test.status === "Completed"
        ).length;

        if (el.totalTests) el.totalTests.textContent = total;
        if (el.pendingTests) el.pendingTests.textContent = pending;
        if (el.processingTests) el.processingTests.textContent = processing;
        if (el.completedTests) el.completedTests.textContent = completed;
    }

    // ==========================================
    // 9. DISPLAY LABORATORY RECORDS
    // ==========================================

    function renderLabTests() {

        const search = (el.labSearch?.value || "")
            .toLowerCase()
            .trim();

        const selectedStatus = el.labStatusFilter?.value || "";

        const filtered = labTests.filter(test => {

            const patient = getPatient(test.patient_id);
            const patientName = patient?.full_name || "";
            const testName = test.test_name || "";

            const matchesSearch =
                patientName.toLowerCase().includes(search) ||
                testName.toLowerCase().includes(search);

            const matchesStatus =
                !selectedStatus || test.status === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        if (!filtered.length) {
            el.labTableBody.innerHTML = `
                <tr>
                    <td colspan="7">No laboratory records found.</td>
                </tr>
            `;
            return;
        }

        el.labTableBody.innerHTML = filtered.map(test => {

            const patient = getPatient(test.patient_id);

            return `
                <tr>
                    <td>${escapeHTML(patient?.full_name || "Unknown Patient")}</td>

                    <td>${escapeHTML(test.test_name)}</td>

                    <td>${escapeHTML(test.category)}</td>

                    <td>${escapeHTML(test.sample_type || "Not specified")}</td>

                    <td>${escapeHTML(formatDate(test.request_date))}</td>

                    <td>
                        <span class="tag ${statusClass(test.status)}">
                            ${escapeHTML(test.status)}
                        </span>
                    </td>

                    <td>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">

                            <button
                                type="button"
                                class="btn btn-primary edit-lab"
                                data-id="${escapeHTML(test.id)}">
                                Edit
                            </button>

                            <button
                                type="button"
                                class="btn print-lab"
                                data-id="${escapeHTML(test.id)}"
                                ${test.status !== "Completed" ? "disabled" : ""}>
                                Report
                            </button>

                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    // ==========================================
    // 10. OPEN NEW TEST FORM
    // ==========================================

    el.openLabForm.addEventListener("click", () => {

        el.labForm.reset();
        el.labRecordId.value = "";

        if (el.labFormTitle) {
            el.labFormTitle.textContent = "New Laboratory Test";
        }

        el.saveLab.textContent = "Save Test";

        showForm();
    });

    // ==========================================
    // 11. CLOSE FORM
    // ==========================================

    el.closeLabForm.addEventListener("click", hideForm);

    // ==========================================
    // 12. RESET FORM
    // ==========================================

    if (el.resetLab) {
        el.resetLab.addEventListener("click", () => {

            el.labForm.reset();
            el.labRecordId.value = "";

            if (el.labFormTitle) {
                el.labFormTitle.textContent = "New Laboratory Test";
            }

            el.saveLab.textContent = "Save Test";
        });
    }

    // ==========================================
    // 13. EDIT TEST
    // ==========================================

    el.labTableBody.addEventListener("click", event => {

        const button = event.target.closest(".edit-lab");

        if (!button) return;

        const test = labTests.find(
            item => String(item.id) === String(button.dataset.id)
        );

        if (!test) {
            alert("Laboratory record not found.");
            return;
        }

        el.labRecordId.value = test.id;
        el.labPatient.value = test.patient_id;
        el.labTestName.value = test.test_name || "";
        el.labCategory.value = test.category || "";
        el.labStatus.value = test.status || "Pending";

        if (el.labSampleType) {
            el.labSampleType.value = test.sample_type || "";
        }

        if (el.labResult) {
            el.labResult.value = test.result || "";
        }

        if (el.labReferenceRange) {
            el.labReferenceRange.value = test.reference_range || "";
        }

        if (el.labNotes) {
            el.labNotes.value = test.notes || "";
        }

        if (el.labFormTitle) {
            el.labFormTitle.textContent = "Edit Laboratory Test";
        }

        el.saveLab.textContent = "Update Test";

        showForm();
    });

    // ==========================================
    // 14. SAVE OR UPDATE TEST
    // ==========================================

    el.labForm.addEventListener("submit", async event => {

        event.preventDefault();

        const patientId = el.labPatient.value;
        const testName = el.labTestName.value.trim();
        const category = el.labCategory.value.trim();
        const status = el.labStatus.value;

        const result = el.labResult?.value.trim() || "";

        if (!patientId || !testName || !category || !status) {
            alert("Please complete all required fields.");
            return;
        }

        if (status === "Completed" && !result) {
            alert("Enter the result before completing the test.");
            return;
        }

        const {
            data: { user },
            error: userError
        } = await supabase.auth.getUser();

        if (userError || !user) {
            alert("Your session has expired. Please log in again.");
            return;
        }

        const recordId = el.labRecordId.value;

        const existingTest = labTests.find(
            test => String(test.id) === String(recordId)
        );

        const completedAt = status === "Completed"
            ? (existingTest?.completed_at || new Date().toISOString())
            : null;

        const testData = {
            patient_id: Number(patientId),
            test_name: testName,
            category: category,
            sample_type: el.labSampleType?.value.trim() || null,
            status: status,
            result: result || null,
            reference_range: el.labReferenceRange?.value.trim() || null,
            notes: el.labNotes?.value.trim() || null,
            updated_at: new Date().toISOString(),
            completed_at: completedAt
        };

        el.saveLab.disabled = true;
        el.saveLab.textContent = "Saving...";

        let response;

        try {

            if (recordId) {

                response = await supabase
                    .from("lab_tests")
                    .update(testData)
                    .eq("id", recordId);

            } else {

                response = await supabase
                    .from("lab_tests")
                    .insert({
                        ...testData,
                        requested_by: user.id
                    });
            }

            if (response.error) {
                throw response.error;
            }

            alert(
                recordId
                    ? "Laboratory test updated successfully."
                    : "Laboratory test saved successfully."
            );

            hideForm();
            await loadLabTests();

        } catch (error) {

            console.error("Laboratory save error:", error);

            alert("Unable to save test: " + error.message);

            el.saveLab.disabled = false;
            el.saveLab.textContent = recordId
                ? "Update Test"
                : "Save Test";
        }
    });

    // ==========================================
    // 15. PRINTABLE LABORATORY REPORT
    // ==========================================

    function printLabReport(testId) {

        const test = labTests.find(
            item => String(item.id) === String(testId)
        );

        if (!test) {
            alert("Laboratory record not found.");
            return;
        }

        if (test.status !== "Completed" || !test.result) {
            alert("Only completed tests with recorded results can be reported.");
            return;
        }

        const patient = getPatient(test.patient_id);

        if (!patient) {
            alert("Patient information could not be found.");
            return;
        }

        const reportWindow = window.open(
            "",
            "_blank",
            "width=900,height=750"
        );

        if (!reportWindow) {
            alert("Please allow pop-ups to print the report.");
            return;
        }

        const report = `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">

                <title>ClinicCare Laboratory Report</title>

                <style>
                    body {
                        font-family: Arial, sans-serif;
                        margin: 35px;
                        color: #1c2923;
                    }

                    .report {
                        max-width: 800px;
                        margin: auto;
                        padding: 30px;
                        border: 1px solid #dce5df;
                    }

                    header {
                        text-align: center;
                        border-bottom: 3px solid #146c43;
                        padding-bottom: 20px;
                    }

                    header h1 {
                        color: #146c43;
                        margin-bottom: 5px;
                    }

                    h2 {
                        color: #146c43;
                        font-size: 18px;
                        margin-top: 25px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                    }

                    td {
                        border: 1px solid #e2e9e4;
                        padding: 12px;
                    }

                    td:first-child {
                        width: 35%;
                        font-weight: bold;
                        background: #f3f8f5;
                    }

                    .result {
                        background: #f3f8f5;
                        border-left: 4px solid #146c43;
                        padding: 18px;
                        white-space: pre-wrap;
                    }

                    footer {
                        margin-top: 35px;
                        padding-top: 15px;
                        border-top: 1px solid #ddd;
                        text-align: center;
                        font-size: 12px;
                        color: #718078;
                    }

                    .print-button {
                        display: block;
                        margin: 25px auto;
                        padding: 12px 25px;
                        background: #146c43;
                        color: white;
                        border: none;
                        border-radius: 6px;
                        cursor: pointer;
                    }

                    @media print {
                        body {
                            margin: 0;
                        }

                        .report {
                            border: none;
                        }

                        .print-button {
                            display: none;
                        }
                    }
                </style>
            </head>

            <body>
                <div class="report">

                    <header>
                        <h1>ClinicCare</h1>
                        <p>Laboratory Department</p>
                        <p>Laboratory Test Report</p>
                    </header>

                    <h2>Patient Information</h2>

                    <table>
                        <tr>
                            <td>Patient Name</td>
                            <td>${escapeHTML(patient.full_name)}</
