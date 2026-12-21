// ============================================
// CLINICCARE - AUTHENTICATION GUARD
// ============================================

(async function () {
    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        window.location.replace("index.html");
        return;
    }

    const { data: { session }, error } = await supabase.auth.getSession();

    if (error || !session) {
        window.location.replace("index.html");
        return;
    }

    const { data: staff, error: staffError } = await supabase
        .from("staff")
        .select("id, full_name, role")
        .eq("id", session.user.id)
        .maybeSingle();

    if (staffError || !staff) {
        await supabase.auth.signOut();
        window.location.replace("index.html");
        return;
    }

    // Store current staff information for the dashboard
    window.currentStaff = staff;

    document.dispatchEvent(
        new CustomEvent("clinicCareAuthenticated", {
            detail: staff
        })
    );
})();
