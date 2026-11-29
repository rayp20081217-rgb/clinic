// ============================================
// CLINICCARE DASHBOARD PROFILE
// ============================================

document.addEventListener("clinicCareAuthenticated", (event) => {
    const staff = event.detail;

    const name = staff.full_name || "Staff Member";
    const role = staff.role || "Staff";

    // Generate initials
    const initials = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word[0])
        .join("")
        .toUpperCase();

    const staffName = document.getElementById("staffName");
    const staffRole = document.getElementById("staffRole");
    const staffAvatar = document.getElementById("staffAvatar");
    const topAvatar = document.getElementById("topAvatar");

    if (staffName) staffName.textContent = name;
    if (staffRole) staffRole.textContent = role.replace(/_/g, " ");
    if (staffAvatar) staffAvatar.textContent = initials;
    if (topAvatar) topAvatar.textContent = initials;
});
// ============================================
// CLINICCARE - LOGOUT SYSTEM
// ============================================

document.addEventListener("DOMContentLoaded", () => {
    const supabase = window.clinicCareSupabase;
    const logoutBtn = document.getElementById("logoutBtn");

    if (!supabase || !logoutBtn) {
        console.error("Supabase or logout button missing.");
        return;
    }

    logoutBtn.addEventListener("click", async () => {
        logoutBtn.disabled = true;
        logoutBtn.textContent = "Signing out...";

        try {
            const { error } = await supabase.auth.signOut();

            if (error) throw error;

            window.location.replace("index.html");

        } catch (error) {
            console.error("Logout error:", error);

            alert("Sign out failed. Please try again.");

            logoutBtn.disabled = false;
            logoutBtn.textContent = "↪ Sign out";
        }
    });
});
