document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. SUPABASE CONNECTION
    // ==========================================

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("ClinicCare Supabase connection not found.");
        alert("Database connection failed. Please refresh the page.");
        return;
    }

    // ==========================================
    // 2. HTML ELEMENTS
    // ==========================================

    const elements = {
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

    const requiredElements = [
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

    for (const name of requiredElements) {
        if (!elements[name]) {
            console.error(`Missing laboratory HTML element: ${name}`);
            alert(`Laboratory page error: ${name} was not found.`);
            return;
        }
    }

    // ==========================================
    // 4. APPLICATION DATA
    // ==========================================

    let patients = [];
    let labTests = [];

    // ==========================================
    // 5. HELPER FUNCTIONS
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

    function formatDate(value) {
        if (!value) return "Not recorded";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Not recorded";
        }

        return date.toLocaleDateString();
    }

    function formatDateTime(value) {
        if (!value) return "Not recorded";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Not recorded";
        }

        return date.toLocaleString();
    }

    function showLabForm() {
        elements.labFormSection.style.display = "block";

        elements.labFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    function hideLabForm() {
        elements.labFormSection.style.display = "none";
        elements.labForm.reset();

        if (elements.labRecordId) {
            elements.labRecordId.value = "";
        }

        if (elements.labFormTitle) {
            elements.labFormTitle.textContent = "New Laboratory Test";
        }

        if (elements.saveLab) {
            elements.saveLab.disabled = false;
            elements.saveLab.textContent = "Save Test";
        }
    }

    function getPatient(patientId) {
        return patients.find(
            patient => String(patient.id) === String(patientId)
        );
    }

    function getStatusClass(status) {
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
            alert("Unable to load patients.");
            return;
        }

        patients = data || [];

        elements.labPatient.innerHTML = `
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
    // 7. LOAD LABORATORY TESTS
    // ==========================================

    async function loadLabTests() {
        elements.labTableBody.innerHTML = `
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

            elements.labTableBody.innerHTML = `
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
    // 8. UPDATE STATISTICS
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

        if (elements.totalTests) {
            elements.totalTests.textContent = total;
        }

        if (elements.pendingTests) {
            elements.pendingTests.textContent = pending;
        }

        if (elements.processingTests) {
            elements.processingTests.textContent = processing;
        }

        if (elements.completedTests) {
            elements.completedTests.textContent = completed;
        }
    }

    // ==========================================
    // 9. DISPLAY LABORATORY RECORDS
    // ==========================================

    function renderLabTests() {
        const searchTerm = (
            elements.labSearch?.value || ""
        ).toLowerCase().trim();

        const selectedStatus =
            elements.labStatusFilter?.value || "";

        const filteredTests = labTests.filter(test => {

            const patient = getPatient(test.patient_id);

            const patientName = patient?.full_name || "";
            const testName = test.test_name || "";

            const matchesSearch =
                patientName.toLowerCase().includes(searchTerm) ||
                testName.toLowerCase().includes(searchTerm);

            const matchesStatus =
                !selectedStatus ||
                test.status === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        if (filteredTests.length === 0) {
            elements.labTableBody.innerHTML = `
                <tr>
                    <td colspan="7">
                        No laboratory records found.
                    </td>
                </tr>
            `;

            return;
        }

        elements.labTableBody.innerHTML = filteredTests.map(test => {

            const patient = getPatient(test.patient_id);

            const patientName =
                patient?.full_name || "Unknown Patient";

            const statusClass = getStatusClass(test.status);

            return `
                <tr>

                    <td>
                        ${escapeHTML(patientName)}
                    </td>

                    <td>
                        ${escapeHTML(test.test_name)}
                    </td>

                    <td>
                        ${escapeHTML(test.category)}
                    </td>

                    <td>
                        ${escapeHTML(test.sample_type || "Not specified")}
                    </td>

                    <td>
                        ${escapeHTML(formatDate(test.request_date))}
                    </td>

                    <td>
                        <span class="tag ${statusClass}">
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

    elements.openLabForm.addEventListener("click", () => {

        elements.labForm.reset();

        if (elements.labRecordId) {
            elements.labRecordId.value = "";
        }

        if (elements.labFormTitle) {
            elements.labFormTitle.textContent = "New Laboratory Test";
        }

        if (elements.saveLab) {
            elements.saveLab.textContent = "Save Test";
        }

        showLabForm();
    });

    // ==========================================
    // 11. CLOSE TEST FORM
    // ==========================================

    elements.closeLabForm.addEventListener("click", hideLabForm);

    // ==========================================
    // 12. RESET TEST FORM
    // ==========================================

    if (elements.resetLab) {
        elements.resetLab.addEventListener("click", () => {

            elements.labForm.reset();

            if (elements.labRecordId) {
                elements.labRecordId.value = "";
            }

            if (elements.labFormTitle) {
                elements.labFormTitle.textContent = "New Laboratory Test";
            }

            if (elements.saveLab) {
                elements.saveLab.textContent = "Save Test";
            }
        });
    }

    // ==========================================
    // 13. EDIT LABORATORY TEST
    // ==========================================

    elements.labTableBody.addEventListener("click", event => {

        const editButton = event.target.closest(".edit-lab");

        if (!editButton) return;

        const testId = editButton.dataset.id;

        const test = labTests.find(
            item => String(item.id) === String(testId)
        );

        if (!test) {
            alert("Laboratory record not found.");
            return;
        }

        elements.labRecordId.value = test.id;
        elements.labPatient.value = test.patient_id;
        elements.labTestName.value = test.test_name || "";
        elements.labCategory.value = test.category || "";

        if (elements.labSampleType) {
            elements.labSampleType.value = test.sample_type || "";
        }

        elements.labStatus.value = test.status || "Pending";

        if (elements.labResult) {
            elements.labResult.value = test.result || "";
        }

        if (elements.labReferenceRange) {
            elements.labReferenceRange.value =
                test.reference_range || "";
        }

        if (elements.labNotes) {
            elements.labNotes.value = test.notes || "";
        }

        if (elements.labFormTitle) {
            elements.labFormTitle.textContent = "Edit Laboratory Test";
        }

        if (elements.saveLab) {
            elements.saveLab.textContent = "Update Test";
        }

        showLabForm();
    });

    // ==========================================
    // 14. SAVE OR UPDATE LABORATORY TEST
    // ==========================================

    elements.labForm.addEventListener("submit", async event => {

        event.preventDefault();

        const patientId = elements.labPatient.value;
        const testName = elements.labTestName.value.trim();
        const category = elements.labCategory.value.trim();
        const status = elements.labStatus.value;

        const result = elements.labResult?.value.trim() || "";

        if (!patientId || !testName || !category || !status) {
            alert("Please complete all required fields.");
            return;
        }

        if (status === "Completed" && !result) {
            alert("Please enter the laboratory result before completing the test.");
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

        const recordId = elements.labRecordId?.value || "";

        const completedAt =
            status === "Completed"
                ? (
                    labTests.find(test => String(test.id) === String(recordId))?.completed_at
                    || new Date().toISOString()
                )
                : null;

        const testData = {
            patient_id: Number(patientId),
            test_name: testName,
            category: category,
            sample_type: elements.labSampleType?.value.trim() || null,
            status: status,
            result: result || null,
            reference_range:
                elements.labReferenceRange?.value.trim() || null,
            notes: elements.labNotes?.value.trim() || null,
            updated_at: new Date().toISOString(),
            completed_at: completedAt
        };

        elements.saveLab.disabled = true;
        elements.saveLab.textContent = "Saving...";

        let response;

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

            console.error("Laboratory save error:", response.error);

            alert(
                "Unable to save laboratory test: " +
                response.error.message
            );

            elements.saveLab.disabled = false;
            elements.saveLab.textContent =
                recordId ? "Update Test" : "Save Test";

            return;
        }

        alert(
            recordId
                ? "Laboratory test updated successfully."
                : "Laboratory test saved successfully."
        );

        hideLabForm();

        await loadLabTests();
    });

    // ==========================================
    // 15. GENERATE PRINTABLE LABORATORY REPORT
    // ==========================================

    function printLabReport(testId) {

        const test = labTests.find(
            item => String(item.id) === String(testId)
        );

        if (!test) {
            alert("Laboratory record not found.");
            return;
        }

        if (test.status !== "Completed") {
            alert("Only completed laboratory tests can be reported.");
            return;
        }

        const patient = getPatient(test.patient_id);

        if (!patient) {
            alert("Patient information could not be found.");
            return;
        }

        if (!test.result) {
            alert("This test does not have a recorded result.");
            return;
        }

        const reportWindow = window.open(
            "",
            "_blank",
            "width=900,height=750"
        );

        if (!reportWindow) {
            alert("Please allow pop-ups to print laboratory reports.");
            return;
        }

        const reportHTML = `
            <!DOCTYPE html>
            <html lang="en">

            <head>

                <meta charset="UTF-8">

                <meta name="viewport"
                      content="width=device-width, initial-scale=1.0">

                <title>Laboratory Report - ClinicCare</title>

                <style>

                    body {
                        font-family: Arial, sans-serif;
                        margin: 40px;
                        color: #1c2923;
                    }

                    .report {
                        max-width: 800px;
                        margin: auto;
                        border: 1px solid #dce5df;
                        padding: 35px;
                    }

                    .header {
                        text-align: center;
                        border-bottom: 3px solid #146c43;
                        padding-bottom: 20px;
                        margin-bottom: 25px;
                    }

                    .header h1 {
                        color: #146c43;
                        margin-bottom: 5px;
                    }

                    .header p {
                        margin: 5px;
                        color: #718078;
                    }

                    h2 {
                        color: #146c43;
                        font-size: 18px;
                        margin-top: 25px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-top: 12px;
                    }

                    td {
                        padding: 12px;
                        border: 1px solid #e2e9e4;
                    }

                    td:first-child {
                        width: 35%;
                        font-weight: bold;
                      
