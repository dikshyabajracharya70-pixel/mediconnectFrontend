

const API_HOST = window.location.hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost';
const API = `http://${API_HOST}/Mediconnect/mediconnectBackend/api`;
window.MEDICONNECT_API_BASE = API;

function mediconnectFetch(url, options = {}) {
    return fetch(url, { ...options, credentials: 'include' });
}

async function mediconnectRegister(role, name, phone, email, password, btnEl, statusEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<span class="loading"></span>';
    statusEl.textContent = '';

    try {
        const res  = await mediconnectFetch(`${API}/auth/register.php`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ name, phone, email, password, role })
        });
        const data = await res.json();

        if (data.status === 'success') {
            statusEl.className = 'status-message success';
            statusEl.textContent = '✓ ' + data.message;
            setTimeout(() => window.location.href = 'login.html', 1500);
        } else {
           
            if (data.errors) {
                const firstError = Object.values(data.errors)[0];
                statusEl.className = 'status-message error';
                statusEl.textContent = firstError;
            } else {
                statusEl.className = 'status-message error';
                statusEl.textContent = data.message || 'Registration failed.';
            }
            btnEl.disabled = false;
            btnEl.textContent = role === 'patient' ? 'Create Account' : 'Join Network';
        }
    } catch (err) {
        statusEl.className = 'status-message error';
        statusEl.textContent = 'Network error. Is XAMPP running?';
        btnEl.disabled = false;
        btnEl.textContent = role === 'patient' ? 'Create Account' : 'Join Network';
    }
}

//login
async function mediconnectLogin(email, password, btnEl, statusEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<span class="loading"></span>';
    statusEl.textContent = '';

    let res;
    try {
        res = await mediconnectFetch(`${API}/auth/login.php`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ email, password })
        });
    } catch (err) {
        console.error('Login request failed:', err);
        statusEl.className = 'status-message error';
        statusEl.textContent = 'Cannot reach the login service. Check Apache and the API URL.';
        btnEl.disabled = false;
        btnEl.textContent = 'Login';
        return;
    }

    let data;
    try {
        const responseBody = await res.text();
        data = JSON.parse(responseBody);
    } catch (err) {
        console.error('Invalid login API response:', { status: res.status, error: err });
        statusEl.className = 'status-message error';
        if (res.status === 404 || res.status === 405) {
            statusEl.textContent = `This page is using an outdated login route (HTTP ${res.status}). Press Ctrl+F5, then open the MediConnect login page again.`;
        } else {
            statusEl.textContent = `The login service returned an invalid response (HTTP ${res.status}). Check the PHP error log.`;
        }
        btnEl.disabled = false;
        btnEl.textContent = 'Login';
        return;
    }

    if (data.status !== 'success') {
        statusEl.className = 'status-message error';
        statusEl.textContent = data.message || 'Invalid email or password.';
        btnEl.disabled = false;
        btnEl.textContent = 'Login';
        return;
    }

    try {
        sessionStorage.setItem('mediconnectUser', JSON.stringify(data.data));
    } catch (err) {
        console.error('Unable to save login session:', err);
        statusEl.className = 'status-message error';
        statusEl.textContent = 'Login succeeded, but the browser could not save the session. Enable site storage and retry.';
        btnEl.disabled = false;
        btnEl.textContent = 'Login';
        return;
    }

    statusEl.className = 'status-message success';
    statusEl.textContent = '✓ Login successful! Redirecting...';
    setTimeout(() => window.location.href = data.data.redirect, 1200);
}

//patioent ko form
async function mediconnectSavePatientProfile(profileData) {
    const user = JSON.parse(sessionStorage.getItem('mediconnectUser') || '{}');
    const res = await mediconnectFetch(`${API}/patient/save-profile.php`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ...profileData, user_id: user.user_id })
    });
    return res.json();
}

//dahboard.html ho
async function mediconnectGetPatientProfile() {
    const res = await mediconnectFetch(`${API}/patient/get-profile.php`);
    return res.json();
}

async function mediconnectGetMedicationHistory(appointmentId = null) {
    const params = appointmentId ? `?appointment_id=${encodeURIComponent(appointmentId)}` : '';
    const res = await mediconnectFetch(`${API}/patient/medication-history.php${params}`);
    return res.json();
}

async function mediconnectSaveMedication(medication, id = null, appointmentId = null) {
    const res = await mediconnectFetch(`${API}/patient/medication-history.php`, {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            ...medication,
            ...(id ? { id } : {}),
            appointment_id: appointmentId
        })
    });
    return res.json();
}

async function mediconnectGetDoctors(search = '', spec = '') {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (spec)   params.append('spec',   spec);
    const res = await mediconnectFetch(`${API}/doctor/get-doctors.php?${params}`);
    return res.json();
}


async function mediconnectBookAppointment(doctorId, apptDate, apptTime, reason) {
    const res = await mediconnectFetch(`${API}/appointments/book.php`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
            doctor_id: doctorId,
            appt_date: apptDate,
            appt_time: apptTime,
            reason
        })
    });
    return res.json();
}


async function mediconnectGetAppointments() {
    const user = JSON.parse(sessionStorage.getItem('mediconnectUser') || '{}');
    const res = await mediconnectFetch(`${API}/appointments/get.php?user_id=${user.user_id}`);
    return res.json();
}


async function mediconnectLogout() {
    await mediconnectFetch(`${API}/auth/logout.php`, { method: 'POST' });
    sessionStorage.clear();
    window.location.href = 'login.html';
}

async function mediconnectCheckSession() {
    try {
        const res  = await mediconnectFetch(`${API}/auth/check-session.php`);
        const data = await res.json();
        if (data.status !== 'success') {
            window.location.href = 'login.html';
            return null;
        }
        return data.data.user;
    } catch {
        window.location.href = 'login.html';
        return null;
    }
}

async function mediconnectSaveDoctorProfile(profileData) {
    const user = JSON.parse(sessionStorage.getItem('mediconnectUser') || '{}');
    const res = await mediconnectFetch(`${API}/doctor/save-profile.php`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ...profileData, user_id: user.user_id })
    });
    return res.json();
}


async function mediconnectGetDoctorProfile(userId) {
    const res = await mediconnectFetch(`${API}/doctor/get-profile.php?user_id=${userId}`);
    return res.json();
}



async function mediconnectAdminGetAppointments() {
    const res = await mediconnectFetch(`${API}/admin/get-appointments.php`);
    return res.json();
}

async function mediconnectAdminGetDoctors() {
    const res = await mediconnectFetch(`${API}/admin/get-doctors.php`);
    return res.json();
}

async function mediconnectAdminGetPatients() {
    const res = await mediconnectFetch(`${API}/admin/get-patients.php`);
    return res.json();
}

async function mediconnectAdminApproveDoctor(userId, action) {
    const res = await mediconnectFetch(`${API}/admin/approve-doctor.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, action: action })
    });
    return res.json();
}