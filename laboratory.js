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
        formSection: document.getElementById("labFormSection"),
        form: document.getElementById("labForm"),
        formTitle: document.getElementById("labFormTitle"),
        recordId: document.getElementById("labRecordId"),

        patient: document.getElementById("labPatient"),
        testName: document.getElementById("labTestName"),
        category: document.getElementById("labCategory"),
        sampleType: document.getElementById("labSampleType"),
        status: document.getElementById("labStatus"),
        result: document.getElementById("labResult"),
        referenceRange: document.getElementById("labReferenceRange"),
        notes: document.getElementById("labNotes"),

        openButton: document.getElementById("openLabForm"),
        closeButton: document.getElementById("closeLabForm"),
        saveButton: document.getElementById("saveLab"),
        resetButton: document.getElementById("resetLab"),

        search: document.getElementById("labSearch"),
        statusFilter: document.getElementById("labStatusFilter"),

        tableBody: document.getElementById("labTableBody"),

        total: document.getElementById("totalTests"),
        pending: document.getElementById("pendingTests"),
        processing: document.getElementById("processingTests"),
        completed: document.getElementById("completedTests")
    };

    const requiredElements = [
        "formSection",
        "form",
        "recordId",
        "patient",
        "testName",
        "category",
        "sampleType",
        "status",
        "openButton",
        "tableBody"
    ];

    for (const key of requiredElements) {
        if (!el[key]) {
            console.error("Missing HTML element:", key);
            alert("Laboratory page is missing: " + key);
            return;
        }
    }

    // ==========================================
    // 3. DATA STORAGE
    // ==========================================

    let patients = [];
    let labTests = [];

    // ==========================================
    // 4. HELPER FUNCTIONS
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

    function resetForm() {
        el.form.reset();
        el.recordId.value = "";

        if (el.formTitle) {
            el.formTitle.textContent = "New Laboratory Test";
        }

        if (el.saveButton) {
            el.saveButton.textContent = "Save Test Request";
            el.saveButton.disabled = false;
        }
    }

    function hideForm() {
        el.formSection.style.display = "none";
        el.formSection.hidden = true;
        resetForm();
    }

    function getPatientName(patientId) {
        const patient = patients.find(
            item => String(item.id) === String(patientId)
        );

        return patient ? patient.full_name : "Unknown Patient";
    }

    function formatDate(date) {
        if (!date) return "—";

        return new Date(date).toLocaleDateString("en-UG", {
            day: "2-digit",
            month: "short",
            year: "numeric"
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
    // 6. LOAD LABORATORY RECORDS
    // ==========================================

    async function loadLabTests() {

        const { data, error } = await supabase
            .from("lab_tests")
            .select("*")
            .order("request_date", { ascending: false });

        if (error) {
            console.error("Laboratory loading error:", error);
            showMessage("Unable to load laboratory records: " + error.message);
            return;
        }

        labTests = data || [];

        renderLabTests();
        renderStatistics();
    }

    // ==========================================
    // 7. DISPLAY LABORATORY RECORDS
    // ==========================================

    function renderLabTests() {

        const searchTerm = el.search
            ? el.search.value.toLowerCase().trim()
            : "";

        const selectedStatus = el.statusFilter
            ? el.statusFilter.value
            : "";

        const filtered = labTests.filter(test => {

            const patientName = getPatientName(
                test.patient_id
            ).toLowerCase();

            const testName = String(
                test.test_name || ""
            ).toLowerCase();

            const matchesSearch =
                patientName.includes(searchTerm) ||
                testName.includes(searchTerm);

            const matchesStatus =
                !selectedStatus ||
                test.status === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        if (filtered.length === 0) {

            el.tableBody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center;">
                        No laboratory records found.
                    </td>
                </tr>
            `;

            return;
        }

        el.tableBody.innerHTML = filtered.map(test => `

            <tr>

                <td>
                    ${escapeHTML(getPatientName(test.patient_id))}
                </td>

                <td>
                    ${escapeHTML(test.test_name)}
                </td>

                <td>
                    ${escapeHTML(test.category)}
                </td>

                <td>
                    ${escapeHTML(test.sample_type || "—")}
                </td>

                <td>
                    ${escapeHTML(formatDate(test.request_date))}
                </td>

                <td>
                    <span class="tag ${escapeHTML(getStatusClass(test.status))}">
                        ${escapeHTML(test.status)}
                    </span>
                </td>

                <td>

                    <button
                        type="button"
                        class="btn btn-primary edit-lab"
                        data-id="${escapeHTML(test.id)}">

                        Edit

                    </button>

                </td>

            </tr>

        `).join("");
    }

    // ==========================================
    // 8. LABORATORY STATISTICS
    // ==========================================

    function renderStatistics() {

        const pending = labTests.filter(
            test => test.status === "Pending"
        );

        const processing = labTests.filter(
            test =>
                test.status === "Processing" ||
                test.status === "Sample Collected"
        );

        const completed = labTests.filter(
            test => test.status === "Completed"
        );

        if (el.total) {
            el.total.textContent = labTests.length;
        }

        if (el.pending) {
            el.pending.textContent = pending.length;
        }

        if (el.processing) {
            el.processing.textContent = processing.length;
        }

        if (el.completed) {
            el.completed.textContent = completed.length;
        }
    }

    // ==========================================
    // 9. NEW LABORATORY REQUEST
    // ==========================================

    el.openButton.addEventListener("click", () => {

        resetForm();
        showForm();

    });

    // ==========================================
    // 10. CLOSE FORM
    // ==========================================

    if (el.closeButton) {
        el.closeButton.addEventListener("click", hideForm);
    }

    if (el.resetButton) {
        el.resetButton.addEventListener("click", resetForm);
    }

    // ==========================================
    // 11. EDIT LABORATORY RECORD
    // ==========================================

    document.addEventListener("click", event => {

        const editButton = event.target.closest(".edit-lab");

        if (!editButton) return;

        const testId = editButton.dataset.id;

        const test = labTests.find(
            item => String(item.id) === String(testId)
        );

        if (!test) {
            showMessage("Laboratory record not found.");
            return;
        }

        resetForm();

        el.recordId.value = test.id;
        el.patient.value = String(test.patient_id);
        el.testName.value = test.test_name;
        el.category.value = test.category;
        el.sampleType.value = test.sample_type || "";
        el.status.value = test.status;

        if (el.result) {
            el.result.value = test.result || "";
        }

        if (el.referenceRange) {
            el.referenceRange.value = test.reference_range || "";
        }

        if (el.notes) {
            el.notes.value = test.notes || "";
        }

        if (el.formTitle) {
            el.formTitle.textContent = "Edit Laboratory Test";
        }

        if (el.saveButton) {
            el.saveButton.textContent = "Update Laboratory Test";
        }

        showForm();

    });

    // ==========================================
    // 12. SAVE OR UPDATE LABORATORY TEST
    // ==========================================

    el.form.addEventListener("submit", async event => {

        event.preventDefault();

        const patientId = el.patient.value;
        const testName = el.testName.value.trim();
        const category = el.category.value;
        const sampleType = el.sampleType.value;
        const status = el.status.value;

        const resultValue = el.result
            ? el.result.value.trim()
            : "";

        const referenceRange = el.referenceRange
            ? el.referenceRange.value.trim()
            : "";

        const notes = el.notes
            ? el.notes.value.trim()
            : "";

        if (!patientId || !testName || !category || !status) {
            showMessage("Please complete all required fields.");
            return;
        }

        const testData = {
            patient_id: Number(patientId),
            test_name: testName,
            category,
            sample_type: sampleType || null,
            status,
            result: resultValue || null,
            reference_range: referenceRange || null,
            notes: notes || null,
            updated_at: new Date().toISOString()
        };

        const testId = el.recordId.value;

        if (el.saveButton) {
            el.saveButton.disabled = true;
            el.saveButton.textContent = testId
                ? "Updating..."
                : "Saving...";
        }

        try {

            let response;

            if (testId) {

                if (status === "Completed" && !resultValue) {
                    throw new Error(
                        "Enter the laboratory result before marking the test as completed."
                    );
                }

                testData.completed_at = status === "Completed"
                    ? new Date().toISOString()
                    : null;

                response = await supabase
                    .from("lab_tests")
                    .update(testData)
                    .eq("id", testId);

            } else {

                const {
                    data: { user },
                    error: authError
                } = await supabase.auth.getUser();

                if (authError) throw authError;

                if (!user) {
                    throw new Error("Please sign in again.");
                }

                if (status === "Completed" && !resultValue) {
                    throw new Error(
                        "Enter the laboratory result before marking the test as completed."
                    );
                }

                testData.requested_by = user.id;

                testData.completed_at = status === "Completed"
                    ? new Date().toISOString()
                    : null;

                response = await supabase
                    .from("lab_tests")
                    .insert([testData]);
            }

            if (response.error) {
                throw response.error;
            }

            showMessage(
                testId
                    ? "Laboratory test updated successfully."
                    : "Laboratory test request saved successfully."
            );

            hideForm();

            await loadLabTests();

        } catch (error) {

            console.error("Laboratory save error:", error);

            showMessage(
                "Unable to save laboratory test: " + error.message
            );

        } finally {

            if (el.saveButton) {
                el.saveButton.disabled = false;

                el.saveButton.textContent = el.recordId.value
                    ? "Update Laboratory Test"
                    : "Save Test Request";
            }

        }

    });

    // ==========================================
    // 13. SEARCH AND FILTERS
    // ==========================================

    if (el.search) {
        el.search.addEventListener("input", renderLabTests);
    }

    if (el.statusFilter) {
        el.statusFilter.addEventListener(
            "change",
            renderLabTests
        );
    }

    // ==========================================
    // 14. INITIALIZE LABORATORY
    // ==========================================

    hideForm();

    await loadPatients();
    await loadLabTests();

    console.log(
        "ClinicCare Laboratory initialized successfully."
    );

});
