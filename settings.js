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

const currentUser = {
    id: null,
    fullName: "",
    email: "",
    role: "",
    isActive: false
};

let staffRecords = [];
let clinicSettingsId = null;

const allowedRoles = [
    "admin",
    "doctor",
    "nurse",
    "receptionist"
];

// ==========================================
// 3. MESSAGE HELPER
// ==========================================

function showMessage(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.style.display = "block";
    element.style.color = isError ? "#b42318" : "#146c43";

    setTimeout(() => {
        element.style.display = "none";
    }, 5000);
}

// ==========================================
// 4. HTML SAFETY HELPER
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
// 5. BUTTON LOADING HELPER
// ==========================================

function setButtonLoading(button, loading, loadingText = "Saving...") {
    if (!button) return;

    if (loading) {
        button.dataset.originalText = button.textContent;
        button.disabled = true;
        button.textContent = loadingText;
    } else {
        button.disabled = false;
        button.textContent =
            button.dataset.originalText || "Save";
    }
}

// ==========================================
// 6. ROLE FORMATTING
// ==========================================

function formatRole(role) {
    if (!role) return "Unknown";

    return role.charAt(0).toUpperCase() +
        role.slice(1).toLowerCase();
}

// ==========================================
// 7. AUTHENTICATION AND USER PROFILE
// ==========================================

async function initializeUser() {
    try {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
            window.location.href = "index.html";
            return false;
        }

        const user = data.user;

        const { data: profile, error: profileError } =
            await supabase
                .from("staff")
                .select(`
                    id,
                    full_name,
                    email,
                    role,
                    is_active
                `)
                .eq("id", user.id)
                .maybeSingle();

        if (profileError) {
            console.error("Profile loading error:", profileError);
            alert("Unable to load your staff profile.");
            return false;
        }

        if (!profile || !profile.is_active) {
            alert("Your staff account is inactive or not registered.");
            await supabase.auth.signOut();
            window.location.href = "index.html";
            return false;
        }

        currentUser.id = user.id;
        currentUser.fullName =
            profile.full_name || user.email || "Staff";
        currentUser.email = profile.email || user.email || "";
        currentUser.role = profile.role;
        currentUser.isActive = profile.is_active;

        const nameElement = getElement("sidebarUserName");
        const roleElement = getElement("sidebarUserRole");

        if (nameElement) {
            nameElement.textContent = currentUser.fullName;
        }

        if (roleElement) {
            roleElement.textContent =
                formatRole(currentUser.role);
        }

        return true;

    } catch (error) {
        console.error("Authentication error:", error);
        alert("An unexpected authentication error occurred.");
        return false;
    }
}

// ==========================================
// 8. PERMISSION HELPERS
// ==========================================

function isAdmin() {
    return (
        currentUser.role === "admin" &&
        currentUser.isActive === true
    );
}

function configurePermissions() {
    const staffTab = document.querySelector(
        '[data-tab="staffManagement"]'
    );

    const saveSettingsButton = getElement("saveClinicSettings");

    if (!isAdmin()) {
        if (staffTab) {
            staffTab.hidden = true;
        }

        if (saveSettingsButton) {
            saveSettingsButton.disabled = true;
        }
    }
}

// ==========================================
// 9. LOAD CLINIC SETTINGS
// ==========================================

async function loadClinicSettings() {
    const message = getElement("clinicSettingsMessage");

    try {
        const { data, error } = await supabase
            .from("clinic_settings")
            .select("*")
            .limit(1)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            showMessage(
                message,
                "No clinic settings record was found.",
                true
            );
            return;
        }

        clinicSettingsId = data.id;

        getElement("clinicName").value =
            data.clinic_name || "";

        getElement("clinicEmail").value =
            data.clinic_email || "";

        getElement("clinicPhone").value =
            data.clinic_phone || "";

        getElement("clinicCurrency").value =
            data.currency || "UGX";

        getElement("clinicTimezone").value =
            data.timezone || "Africa/Kampala";

        getElement("clinicAddress").value =
            data.clinic_address || "";

    } catch (error) {
        console.error("Clinic settings loading error:", error);

        showMessage(
            message,
            "Unable to load clinic settings: " + error.message,
            true
        );
    }
}

// ==========================================
// 10. SAVE CLINIC SETTINGS
// ==========================================

async function saveClinicSettings(event) {
    event.preventDefault();

    if (!isAdmin()) {
        showMessage(
            getElement("clinicSettingsMessage"),
            "Only administrators can update clinic settings.",
            true
        );
        return;
    }

    const button = getElement("saveClinicSettings");
    const message = getElement("clinicSettingsMessage");

    const settings = {
        clinic_name: getElement("clinicName").value.trim(),
        clinic_email: getElement("clinicEmail").value.trim(),
        clinic_phone: getElement("clinicPhone").value.trim(),
        currency: getElement("clinicCurrency").value,
        timezone: getElement("clinicTimezone").value,
        clinic_address: getElement("clinicAddress").value.trim(),
        updated_by: currentUser.id,
        updated_at: new Date().toISOString()
    };

    if (!settings.clinic_name) {
        showMessage(
            message,
            "Please enter the clinic name.",
            true
        );
        return;
    }

    if (
        settings.clinic_email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.clinic_email)
    ) {
        showMessage(
            message,
            "Please enter a valid clinic email address.",
            true
        );
        return;
    }

    setButtonLoading(button, true, "Saving...");

    try {
        let query;

        if (clinicSettingsId) {
            query = supabase
                .from("clinic_settings")
                .update(settings)
                .eq("id", clinicSettingsId);
        } else {
            query = supabase
                .from("clinic_settings")
                .insert(settings);
        }

        const { data, error } = await query
            .select()
            .single();

        if (error) throw error;

        clinicSettingsId = data.id;

        showMessage(
            message,
            "Clinic settings saved successfully."
        );

    } catch (error) {
        console.error("Saving clinic settings failed:", error);

        showMessage(
            message,
            "Unable to save settings: " + error.message,
            true
        );

    } finally {
        setButtonLoading(button, false);
    }
}

// PART 2 CONTINUES BELOW
    // ==========================================
// 11. LOAD STAFF RECORDS
// ==========================================

async function loadStaff() {
    if (!isAdmin()) return;

    const message = getElement("staffTableMessage");

    try {
        if (message) {
            message.textContent = "Loading staff records...";
        }

        const { data, error } = await supabase
            .from("staff")
            .select(`
                id,
                full_name,
                email,
                phone,
                role,
                department,
                job_title,
                is_active,
                created_at,
                updated_at
            `)
            .order("created_at", { ascending: false });

        if (error) throw error;

        staffRecords = data || [];

        updateStaffStatistics();
        renderStaffTable();

        if (message) {
            message.textContent =
                `${staffRecords.length} staff record(s) loaded.`;
        }

    } catch (error) {
        console.error("Staff loading error:", error);

        if (message) {
            message.textContent =
                "Unable to load staff: " + error.message;
        }
    }
}


// ==========================================
// 12. STAFF STATISTICS
// ==========================================

function updateStaffStatistics() {
    const total = staffRecords.length;

    const active = staffRecords.filter(
        staff => staff.is_active
    ).length;

    const inactive = total - active;

    const admins = staffRecords.filter(
        staff => staff.role === "admin" && staff.is_active
    ).length;

    getElement("totalStaff").textContent = total;
    getElement("activeStaff").textContent = active;
    getElement("inactiveStaff").textContent = inactive;
    getElement("adminStaff").textContent = admins;
}


// ==========================================
// 13. RENDER STAFF TABLE
// ==========================================

function renderStaffTable() {
    const tableBody = getElement("staffTableBody");

    if (!tableBody) return;

    const search = (
        getElement("staffSearch").value || ""
    ).toLowerCase().trim();

    const statusFilter =
        getElement("staffStatusFilter").value;

    const filteredStaff = staffRecords.filter(staff => {
        const matchesSearch = [
            staff.full_name,
            staff.email,
            staff.phone,
            staff.role,
            staff.department,
            staff.job_title
        ].some(value =>
            String(value || "").toLowerCase().includes(search)
        );

        const matchesStatus =
            statusFilter === "all" ||
            (statusFilter === "active" && staff.is_active) ||
            (statusFilter === "inactive" && !staff.is_active);

        return matchesSearch && matchesStatus;
    });

    if (filteredStaff.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7">
                    No matching staff records found.
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = filteredStaff.map(staff => {
        const status = staff.is_active
            ? "Active"
            : "Inactive";

        const statusClass = staff.is_active
            ? "success"
            : "danger";

        const actionText = staff.is_active
            ? "Deactivate"
            : "Activate";

        const safeId = escapeHTML(staff.id);

        return `
            <tr>
                <td>${escapeHTML(staff.full_name)}</td>

                <td>${escapeHTML(staff.email)}</td>

                <td>${escapeHTML(formatRole(staff.role))}</td>

                <td>${escapeHTML(staff.department || "—")}</td>

                <td>
                    <span class="tag ${statusClass}">
                        ${status}
                    </span>
                </td>

                <td>
                    ${escapeHTML(
                        staff.created_at
                            ? new Date(staff.created_at).toLocaleDateString()
                            : "—"
                    )}
                </td>

                <td>
                    <button
                        type="button"
                        class="btn btn-secondary"
                        data-action="edit"
                        data-id="${safeId}">
                        Edit
                    </button>

                    <button
                        type="button"
                        class="btn ${staff.is_active ? "btn-danger" : "btn-primary"}"
                        data-action="status"
                        data-id="${safeId}">
                        ${actionText}
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}


// ==========================================
// 14. OPEN STAFF FORM
// ==========================================

function openStaffForm(staff = null) {
    if (!isAdmin()) {
        alert("Only administrators can manage staff.");
        return;
    }

    const form = getElement("staffForm");
    const section = getElement("staffFormSection");

    form.reset();

    getElement("staffRecordId").value =
        staff ? staff.id : "";

    getElement("staffFormTitle").textContent =
        staff ? "Edit Staff Member" : "Staff Information";

    getElement("staffFullName").value =
        staff?.full_name || "";

    getElement("staffEmail").value =
        staff?.email || "";

    getElement("staffPhone").value =
        staff?.phone || "";

    getElement("staffRole").value =
        staff?.role || "receptionist";

    getElement("staffDepartment").value =
        staff?.department || "";

    getElement("staffJobTitle").value =
        staff?.job_title || "";

    // Email belongs to the authentication account.
    // This form does not change the login email.
    getElement("staffEmail").readOnly = true;

    getElement("staffFormMessage").textContent = "";

    section.hidden = false;

    section.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// ==========================================
// 15. CLOSE STAFF FORM
// ==========================================

function closeStaffForm() {
    getElement("staffForm").reset();

    getElement("staffRecordId").value = "";

    getElement("staffFormSection").hidden = true;

    getElement("staffFormMessage").textContent = "";
}


// ==========================================
// 16. SAVE STAFF CHANGES
// ==========================================

async function saveStaffChanges(event) {
    event.preventDefault();

    if (!isAdmin()) {
        showMessage(
            getElement("staffFormMessage"),
            "Only administrators can edit staff records.",
            true
        );
        return;
    }

    const message = getElement("staffFormMessage");
    const button = getElement("saveStaff");

    const staffId = getElement("staffRecordId").value;

    const staffMember = staffRecords.find(
        member => member.id === staffId
    );

    if (!staffMember) {
        showMessage(
            message,
            "Staff record not found. Refresh the staff list.",
            true
        );
        return;
    }

    const fullName =
        getElement("staffFullName").value.trim();

    const phone =
        getElement("staffPhone").value.trim();

    const newRole =
        getElement("staffRole").value;

    const department =
        getElement("staffDepartment").value.trim();

    const jobTitle =
        getElement("staffJobTitle").value.trim();

    if (!fullName) {
        showMessage(message, "Full name is required.", true);
        return;
    }

    if (!allowedRoles.includes(newRole)) {
        showMessage(message, "Invalid staff role selected.", true);
        return;
    }

    // Prevent an administrator from changing their own role.
    if (
        staffMember.id === currentUser.id &&
        newRole !== "admin"
    ) {
        showMessage(
            message,
            "You cannot change your own administrator role.",
            true
        );
        return;
    }

    // Protect the last active administrator.
    if (
        staffMember.role === "admin" &&
        staffMember.is_active &&
        newRole !== "admin"
    ) {
        const activeAdmins = staffRecords.filter(
            member =>
                member.role === "admin" &&
                member.is_active
        );

        if (activeAdmins.length <= 1) {
            showMessage(
                message,
                "You cannot remove the last active administrator.",
                true
            );
            return;
        }
    }

    const updates = {
        full_name: fullName,
        phone: phone || null,
        role: newRole,
        department: department || null,
        job_title: jobTitle || null,
        updated_at: new Date().toISOString()
    };

    setButtonLoading(button, true, "Updating...");

    try {
        const { error } = await supabase
            .from("staff")
            .update(updates)
            .eq("id", staffId);

        if (error) throw error;

        showMessage(
            message,
            "Staff record updated successfully."
        );

        await loadStaff();

        setTimeout(closeStaffForm, 1000);

    } catch (error) {
        console.error("Staff update error:", error);

        showMessage(
            message,
            "Unable to update staff: " + error.message,
            true
        );

    } finally {
        setButtonLoading(button, false);
    }
}

// PART 3 CONTINUES BELOW
    // ==========================================
// 17. ACTIVATE / DEACTIVATE STAFF
// ==========================================

async function toggleStaffStatus(staffId) {
    if (!isAdmin()) {
        alert("Only administrators can change staff status.");
        return;
    }

    const staffMember = staffRecords.find(
        member => member.id === staffId
    );

    if (!staffMember) {
        alert("Staff member not found.");
        return;
    }

    // Prevent self-deactivation.
    if (
        staffMember.id === currentUser.id &&
        staffMember.is_active
    ) {
        alert("You cannot deactivate your own account.");
        return;
    }

    const newStatus = !staffMember.is_active;

    // Prevent deactivation of the last active administrator.
    if (
        staffMember.role === "admin" &&
        staffMember.is_active &&
        !newStatus
    ) {
        const activeAdmins = staffRecords.filter(
            member =>
                member.role === "admin" &&
                member.is_active
        );

        if (activeAdmins.length <= 1) {
            alert("You cannot deactivate the last active administrator.");
            return;
        }
    }

    const action = newStatus ? "activate" : "deactivate";

    if (!confirm(
        `Are you sure you want to ${action} ${staffMember.full_name}?`
    )) {
        return;
    }

    try {
        const { error } = await supabase.rpc(
            "set_staff_status",
            {
                target_staff_id: staffMember.id,
                new_status: newStatus
            }
        );

        if (error) throw error;

        alert(`Staff account successfully ${action}d.`);

        await loadStaff();

    } catch (error) {
        console.error("Staff status update error:", error);

        alert(
            "Unable to update staff status: " + error.message
        );
    }
}


// ==========================================
// 18. STAFF TABLE ACTIONS
// ==========================================

getElement("staffTableBody").addEventListener(
    "click",
    async event => {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const staffId = button.dataset.id;
        const action = button.dataset.action;

        if (action === "edit") {
            const staffMember = staffRecords.find(
                member => member.id === staffId
            );

            if (staffMember) {
                openStaffForm(staffMember);
            }
        }

        if (action === "status") {
            await toggleStaffStatus(staffId);
        }
    }
);


// ==========================================
// 19. SETTINGS TAB NAVIGATION
// ==========================================

document.querySelectorAll("[data-tab]").forEach(tab => {
    tab.addEventListener("click", async () => {
        const target = tab.dataset.tab;

        if (
            target === "staffManagement" &&
            !isAdmin()
        ) {
            return;
        }

        document.querySelectorAll("[data-tab]").forEach(item => {
            item.classList.remove("active");
        });

        document.querySelectorAll(".tab-panel").forEach(panel => {
            panel.hidden = true;
        });

        tab.classList.add("active");

        const targetPanel = getElement(target);

        if (targetPanel) {
            targetPanel.hidden = false;
        }

        if (target === "staffManagement") {
            await loadStaff();
        }
    });
});


// ==========================================
// 20. STAFF SEARCH AND FILTER
// ==========================================

getElement("staffSearch").addEventListener(
    "input",
    renderStaffTable
);

getElement("staffStatusFilter").addEventListener(
    "change",
    renderStaffTable
);

getElement("refreshStaff").addEventListener(
    "click",
    loadStaff
);


// ==========================================
// 21. STAFF FORM EVENTS
// ==========================================

getElement("staffForm").addEventListener(
    "submit",
    saveStaffChanges
);

getElement("closeStaffForm").addEventListener(
    "click",
    closeStaffForm
);

getElement("cancelStaffEdit").addEventListener(
    "click",
    closeStaffForm
);


// ==========================================
// 22. CLINIC SETTINGS FORM EVENTS
// ==========================================

getElement("clinicSettingsForm").addEventListener(
    "submit",
    saveClinicSettings
);

getElement("clinicSettingsForm").addEventListener(
    "reset",
    () => {
        setTimeout(loadClinicSettings, 0);
    }
);


// ==========================================
// 23. INITIALIZE SETTINGS MODULE
// ==========================================

async function initializeSettings() {
    const authenticated = await initializeUser();

    if (!authenticated) {
        return;
    }

    configurePermissions();

    await loadClinicSettings();

    if (isAdmin()) {
        await loadStaff();
    }

    console.log(
        "ClinicCare Settings and Staff module loaded successfully."
    );
}

await initializeSettings();

});
