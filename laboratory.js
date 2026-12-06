    document.addEventListener("DOMContentLoaded", () => {
    "use strict";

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
        "labRecordId",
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

    function showForm() {
        el.labFormSection.style.display = "block";

        el.labFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function resetForm() {
        el.labForm.reset();
        el.labRecordId.value = "";

        if (el.labFormTitle) {
            el.labFormTitle.textContent = "New Laboratory Test";
        }

        el.saveLab.disabled = false;
        el.saveLab.textContent = "Save Test";
    }

    function hideForm() {
        el.labFormSection.style.display = "none";
        resetForm();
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
            throw error;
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
                    <td colspan="7">
                        Unable to load laboratory records.
                    </td>
                </tr>
            `;

            throw error;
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

            const patientName = String(
                patient?.full_name || ""
            ).toLowerCase();

            const testName = String(
                test.test_name || ""
            ).toLowerCase();

            const matchesSearch =
                patientName.includes(search) ||
                testName.includes(search);

            const matchesStatus =
                !selectedStatus ||
                test.status === selectedStatus;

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

            const reportDisabled =
                test.status !== "Completed" || !test.result;

            return `
                <tr>
                    <td>
                        ${escapeHTML(patient?.full_name || "Unknown Patient")}
                    </td>

                    <td>${escapeHTML(test.test_name)}</td>

                    <td>${escapeHTML(test.category)}</td>

                    <td>
                        ${escapeHTML(test.sample_type || "Not specified")}
                    </td>

                    <td>
                        ${escapeHTML(formatDate(test.request_date))}
                    </td>

                    <td>
                        <span class="tag ${statusClass(test.status)}">
                            ${escapeHTML(test.status)}
                        </span>
                    </td>

                    <td>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">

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
                                ${reportDisabled ? "disabled" : ""}>
                                Report
                            </button>

                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    // PART 1 ENDS HERE.
    // PART 2 WILL CONTINUE FROM THIS POINT.// ==========================================
    // 10. OPEN NEW TEST FORM
    // ==========================================

    el.openLabForm.addEventListener("click", () => {
        resetForm();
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
        el.resetLab.addEventListener("click", resetForm);
    }

    // ==========================================
    // 13. EDIT LABORATORY TEST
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

        if (!patients.some(
            patient => String(patient.id) === String(patientId)
        )) {
            alert("Please select a valid patient.");
            return;
        }

        el.saveLab.disabled = true;
        el.saveLab.textContent = "Saving...";

        try {
            const {
                data: { user },
                error: userError
            } = await supabase.auth.getUser();

            if (userError) throw userError;

            if (!user) {
                throw new Error(
                    "Your session has expired. Please log in again."
                );
            }

            const recordId = el.labRecordId.value;

            const existingTest = labTests.find(
                test => String(test.id) === String(recordId)
            );

            const completedAt = status === "Completed"
                ? (
                    existingTest?.completed_at ||
                    new Date().toISOString()
                )
                : null;

            const testData = {
                patient_id: Number(patientId),
                test_name: testName,
                category: category,
                sample_type: el.labSampleType?.value.trim() || null,
                status: status,
                result: result || null,
                reference_range:
                    el.labReferenceRange?.value.trim() || null,
                notes: el.labNotes?.value.trim() || null,
                updated_at: new Date().toISOString(),
                completed_at: completedAt
            };

            let response;

            if (recordId) {
                response = await supabase
                    .from("lab_tests")
                    .update(testData)
                    .eq("id", recordId)
                    .select()
                    .maybeSingle();
            } else {
                response = await supabase
                    .from("lab_tests")
                    .insert({
                        ...testData,
                        requested_by: user.id
                    })
                    .select()
                    .single();
            }

            if (response.error) {
                throw response.error;
            }

            if (!response.data) {
                throw new Error(
                    "No record was returned. Check database permissions."
                );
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

            alert(
                "Unable to save laboratory test: " +
                (error.message || "Unknown error")
            );

            el.saveLab.disabled = false;

            el.saveLab.textContent =
                el.labRecordId.value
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
            background: #fff;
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
            vertical-align: top;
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
            overflow-wrap: anywhere;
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
                <td>${escapeHTML(patient.full_name)}</td>
            </tr>

            <tr>
                <td>Patient Number</td>
                <td>${escapeHTML(patient.patient_number || "Not recorded")}</td>
            </tr>
        </table>

        <h2>Test Information</h2>

        <table>
            <tr>
                <td>Test Name</td>
                <td>${escapeHTML(test.test_name)}</td>
            </tr>

            <tr>
                <td>Category</td>
                <td>${escapeHTML(test.category)}</td>
            </tr>

            <tr>
                <td>Sample Type</td>
                <td>${escapeHTML(test.sample_type || "Not recorded")}</td>
            </tr>

            <tr>
                <td>Request Date</td>
                <td>${escapeHTML(formatDateTime(test.request_date))}</td>
            </tr>

            <tr>
                <td>Completion Date</td>
                <td>${escapeHTML(formatDateTime(test.completed_at))}</td>
            </tr>

            <tr>
                <td>Status</td>
                <td>${escapeHTML(test.status)}</td>
            </tr>
        </table>

        <h2>Recorded Result</h2>

        <div class="result">
            ${escapeHTML(test.result)}
        </div>

        <h2>Reference Range</h2>

        <div class="result">
            ${escapeHTML(test.reference_range || "Not recorded")}
        </div>

        <h2>Additional Notes</h2>

        <div class="result">
            ${escapeHTML(test.notes || "No additional notes")}
        </div>

        <footer>
            <p>ClinicCare Laboratory Department</p>

            <p>
                Generated on:
                ${escapeHTML(formatDateTime(new Date().toISOString()))}
            </p>

            <p>
                This report displays recorded information.
                Results must be reviewed by qualified laboratory personnel.
            </p>
        </footer>

        <button
            class="print-button"
            onclick="window.print()">
            Print / Save as PDF
        </button>

    </div>
</body>
</html>
        `;

        reportWindow.document.open();
        reportWindow.document.write(report);
        reportWindow.document.close();
    }

    // ==========================================
    // 16. REPORT BUTTON
    // ==========================================

    el.labTableBody.addEventListener("click", event => {
        const button = event.target.closest(".print-lab");

        if (!button) return;

        printLabReport(button.dataset.id);
    });

    // ==========================================
    // 17. SEARCH
    // ==========================================

    if (el.labSearch) {
        el.labSearch.addEventListener("input", renderLabTests);
    }

    // ==========================================
    // 18. STATUS FILTER
    // ==========================================

    if (el.labStatusFilter) {
        el.labStatusFilter.addEventListener(
            "change",
            renderLabTests
        );
    }

    // ==========================================
    // 19. INITIALIZE LABORATORY
    // ==========================================

    async function initializeLaboratory() {
        try {
            hideForm();

            await loadPatients();
            await loadLabTests();

            console.log(
                "ClinicCare Laboratory initialized successfully."
            );

        } catch (error) {
            console.error(
                "Laboratory initialization error:",
                error
            );

            alert(
                "Laboratory initialization failed: " +
                (error.message || "Unknown error")
            );
        }
    }

    initializeLaboratory();

});
