// ============================================
// CLINICCARE LOGIN SYSTEM
// ============================================

document.addEventListener("DOMContentLoaded", () => {
    const supabase = window.clinicCareSupabase;
    const loginForm = document.getElementById("loginForm");
    const loginMessage = document.getElementById("loginMessage");

    if (!supabase || !loginForm) {
        console.error("Supabase or login form missing.");
        return;
    }

    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const button = loginForm.querySelector('button[type="submit"]');

        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = "Signing in...";

        if (loginMessage) loginMessage.textContent = "Authenticating...";

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            const { data: staff, error: staffError } = await supabase
                .from("staff")
                .select("id, full_name, role")
                .eq("id", data.user.id)
                .maybeSingle();

            if (staffError) {
                console.error("Staff query error:", staffError);
                throw new Error("Database error: " + staffError.message);
            }

            if (!staff) {
                await supabase.auth.signOut();
                throw new Error("No staff profile found for this account.");
            }

            if (loginMessage) loginMessage.textContent = "Login successful!";

            window.location.href = "dashboard.html";

        } catch (error) {
            console.error("Login error:", error);

            if (loginMessage) {
                loginMessage.textContent = error.message;
            } else {
                alert(error.message);
            }
        } finally {
            button.disabled = false;
            button.textContent = originalText;
        }
    });
});
