const STORAGE_KEYS = {
    donors: "lifelink_donors_v1",
    requests: "lifelink_requests_v1"
};

const $ = (selector) => document.querySelector(selector);

const bloodGroups = [
    "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"
];

// Blood group compatibility
const compatibility = {
    "O-": ["O-"],
    "O+": ["O-", "O+"],
    "A-": ["O-", "A-"],
    "A+": ["O-", "O+", "A-", "A+"],
    "B-": ["O-", "B-"],
    "B+": ["O-", "O+", "B-", "B+"],
    "AB-": ["O-", "A-", "B-", "AB-"],
    "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
};

let donors = loadData(STORAGE_KEYS.donors, []);
let requests = loadData(STORAGE_KEYS.requests, []);

// Load saved data
function loadData(key, fallback) {
    try {
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : fallback;
    } catch (error) {
        return fallback;
    }
}

// Save data
function saveData() {
    localStorage.setItem(STORAGE_KEYS.donors, JSON.stringify(donors));
    localStorage.setItem(STORAGE_KEYS.requests, JSON.stringify(requests));
}

// Display notification
function showToast(message) {
    const toast = $("#toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(() => {
        toast.classList.remove("show");
    }, 2600);
}

// Prevent HTML injection
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Calculate days since last donation
function daysSince(dateString) {
    if (!dateString) return Infinity;

    const donationDate = new Date(dateString + "T00:00:00");

    return Math.floor(
        (new Date() - donationDate) / 86400000
    );
}

// Check 90-day eligibility
function isEligible(donor) {
    return daysSince(donor.lastDonation) >= 90;
}

// Display eligibility status
function statusHTML(donor) {
    if (isEligible(donor)) {
        return '<span class="pill yes">Eligible</span>';
    }

    const remainingDays = Math.max(
        0,
        90 - daysSince(donor.lastDonation)
    );

    return `<span class="pill no">Wait ${remainingDays} days</span>`;
}

// Haversine formula for calculating distance
function haversine(lat1, lon1, lat2, lon2) {

    const toRadians = degrees => degrees * Math.PI / 180;

    const earthRadius = 6371;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return 2 * earthRadius *
        Math.asin(Math.sqrt(a));
}

// Validate GPS coordinates
function validCoordinates(lat, lng) {
    return Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 && lat <= 90 &&
        lng >= -180 && lng <= 180;
}

// Update dashboard
function renderDashboard() {

    const eligibleCount = donors.filter(isEligible).length;

    const groupsPresent = new Set(
        donors.map(donor => donor.bloodGroup)
    ).size;

    $("#total-donors").textContent = donors.length;

    $("#eligible-donors").textContent = eligibleCount;

    $("#total-requests").textContent = requests.length;

    $("#blood-groups").textContent = groupsPresent;

    $("#analytics-eligible").textContent = eligibleCount;

    $("#analytics-ineligible").textContent =
        donors.length - eligibleCount;

    $("#analytics-requests").textContent = requests.length;

    $("#donor-count-label").textContent =
        `${donors.length} donor records`;

    // Recently registered donors
    const recentDonors = [...donors].reverse().slice(0, 5);

    $("#recent-donors").innerHTML = recentDonors.length
        ? recentDonors.map(donor => `
            <tr>
                <td class="person">${escapeHTML(donor.name)}</td>
                <td><span class="blood">${donor.bloodGroup}</span></td>
                <td>${escapeHTML(donor.phone)}</td>
                <td>${statusHTML(donor)}</td>
            </tr>
        `).join("")
        : '<tr><td colspan="4" class="empty">No donors registered yet.</td></tr>';

    renderDonorTable();
    renderBloodGroupChart();
    renderRequestHistory();
}

// Display donor table
function renderDonorTable() {

    const searchTerm = $("#donor-search").value.toLowerCase();

    const filteredDonors = donors.filter(donor => {

        const searchableText =
            `${donor.name} ${donor.bloodGroup} ${donor.phone}`.toLowerCase();

        return searchableText.includes(searchTerm);
    });

    $("#donor-table").innerHTML = filteredDonors.length
        ? filteredDonors.map(donor => `
            <tr>
                <td class="person">${escapeHTML(donor.name)}</td>
                <td><span class="blood">${donor.bloodGroup}</span></td>
                <td>${escapeHTML(donor.phone)}</td>
                <td>${escapeHTML(donor.lastDonation)}</td>
                <td>${statusHTML(donor)}</td>
                <td>${escapeHTML(donor.location)}</td>
                <td>
                    <button class="text-button delete-donor"
                        data-id="${escapeHTML(donor.id)}">
                        Delete
                    </button>
                </td>
            </tr>
        `).join("")
        : '<tr><td colspan="7" class="empty">No matching donors found.</td></tr>';
}

// Blood group analytics
function renderBloodGroupChart() {

    const counts = {};

    bloodGroups.forEach(group => {
        counts[group] = donors.filter(
            donor => donor.bloodGroup === group
        ).length;
    });

    const maximum = Math.max(1, ...Object.values(counts));

    $("#blood-chart").innerHTML = bloodGroups.map(group => {

        const percentage = (counts[group] / maximum) * 100;

        return `
            <div class="bar-row">
                <strong>${group}</strong>

                <div class="bar-track">
                    <div class="bar-fill"
                        style="width:${percentage}%">
                    </div>
                </div>

                <span>${counts[group]}</span>
            </div>
        `;

    }).join("");
}

// Display emergency request history
function renderRequestHistory() {

    $("#request-table").innerHTML = requests.length
        ? [...requests].reverse().map(request => `
            <tr>
                <td class="person">${escapeHTML(request.patient)}</td>
                <td><span class="blood">${request.bloodGroup}</span></td>
                <td>${escapeHTML(request.hospital)}</td>
                <td>${request.radius} km</td>
                <td>${escapeHTML(request.date)}</td>
                <td>${request.matches}</td>
            </tr>
        `).join("")
        : '<tr><td colspan="6" class="empty">No emergency requests created yet.</td></tr>';
}

// Navigate between pages
function switchSection(sectionName) {

    document.querySelectorAll(".page-section").forEach(section => {
        section.classList.toggle(
            "active",
            section.id === sectionName
        );
    });

    document.querySelectorAll(".nav-link").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.section === sectionName
        );
    });

    const titles = {
        dashboard: "Dashboard",
        donors: "Donor Management",
        emergency: "Emergency Request",
        analytics: "Analytics"
    };

    $("#page-title").textContent =
        titles[sectionName] || "Dashboard";
}

// Navigation event listeners
document.querySelectorAll(".nav-link").forEach(button => {

    button.addEventListener("click", () => {
        switchSection(button.dataset.section);
    });

});

document.querySelectorAll("[data-go]").forEach(button => {

    button.addEventListener("click", () => {
        switchSection(button.dataset.go);
    });

});

// Get current location
function useCurrentLocation(latInput, lngInput) {

    if (!navigator.geolocation) {
        showToast("Geolocation is not supported.");
        return;
    }

    navigator.geolocation.getCurrentPosition(

        position => {

            latInput.value =
                position.coords.latitude.toFixed(6);

            lngInput.value =
                position.coords.longitude.toFixed(6);

            showToast("Location coordinates added.");

        },

        () => {
            showToast("Unable to get location. Check permission.");
        },

        {
            enableHighAccuracy: true,
            timeout: 10000
        }

    );
}

// Donor location button
$("#get-donor-location").addEventListener("click", () => {

    useCurrentLocation(
        $('#donor-form [name="lat"]'),
        $('#donor-form [name="lng"]')
    );

});

// Hospital location button
$("#get-hospital-location").addEventListener("click", () => {

    useCurrentLocation(
        $('#request-form [name="lat"]'),
        $('#request-form [name="lng"]')
    );

});

// Register donor
$("#donor-form").addEventListener("submit", event => {

    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const donor = Object.fromEntries(formData.entries());

    donor.lat = Number(donor.lat);
    donor.lng = Number(donor.lng);

    if (!validCoordinates(donor.lat, donor.lng)) {
        showToast("Enter valid GPS coordinates.");
        return;
    }

    if (new Date(donor.lastDonation + "T00:00:00") > new Date()) {
        showToast("Donation date cannot be in the future.");
        return;
    }

    donor.id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : String(Date.now() + Math.random());

    donors.push(donor);

    saveData();

    event.currentTarget.reset();

    renderDashboard();

    showToast("Donor registered successfully.");

});

// Search donors
$("#donor-search").addEventListener("input", () => {

    renderDonorTable();

});

// Delete donor
$("#donor-table").addEventListener("click", event => {

    const button = event.target.closest(".delete-donor");

    if (!button) return;

    if (!confirm("Delete this donor record?")) return;

    donors = donors.filter(
        donor => donor.id !== button.dataset.id
    );

    saveData();

    renderDashboard();

    showToast("Donor deleted successfully.");

});

// Emergency blood request
$("#request-form").addEventListener("submit", event => {

    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const request = Object.fromEntries(formData.entries());

    request.lat = Number(request.lat);
    request.lng = Number(request.lng);
    request.radius = Number(request.radius);

    if (!validCoordinates(request.lat, request.lng)) {
        showToast("Enter valid hospital coordinates.");
        return;
    }

    // Get compatible donor blood groups
    const compatibleGroups =
        compatibility[request.bloodGroup] || [];

    // Find eligible donors within radius
    const matchingDonors = donors

        .map(donor => ({

            ...donor,

            distance: haversine(
                request.lat,
                request.lng,
                Number(donor.lat),
                Number(donor.lng)
            )

        }))

        .filter(donor =>

            compatibleGroups.includes(donor.bloodGroup) &&
            isEligible(donor) &&
            donor.distance <= request.radius

        )

        .sort((a, b) => a.distance - b.distance);

    request.id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : String(Date.now());

    request.matches = matchingDonors.length;

    request.date = new Date().toLocaleString();

    requests.push(request);

    saveData();

    renderDashboard();

    displayMatchingDonors(request, matchingDonors);

    showToast(`${matchingDonors.length} matching donors found.`);

});

// Display matching donors
function displayMatchingDonors(request, matchingDonors) {

    $("#results-panel").hidden = false;

    $("#results-summary").textContent =
        `${request.bloodGroup} compatible donors within ${request.radius} km of ${request.hospital}`;

    $("#match-count").textContent =
        `${matchingDonors.length} matches`;

    if (matchingDonors.length === 0) {

        $("#match-table").innerHTML = `
            <tr>
                <td colspan="7" class="empty">
                    No compatible eligible donors found.
                    Try increasing the radius or registering more donors.
                </td>
            </tr>
        `;

    } else {

        $("#match-table").innerHTML = matchingDonors.map(donor => {

            const message =
                `Hello ${donor.name}, there is an urgent blood requirement for ${request.bloodGroup} at ${request.hospital}. Please contact ${request.contact} if you are willing and medically eligible to donate.`;

            const phoneNumber =
                String(donor.phone).replace(/\D/g, "");

            const whatsappURL =
                `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;

            const mapURL =
                `https://www.google.com/maps/dir/?api=1&origin=${request.lat},${request.lng}&destination=${donor.lat},${donor.lng}`;

            return `
                <tr>

                    <td class="person">
                        ${escapeHTML(donor.name)}
                    </td>

                    <td>
                        <span class="blood">${donor.bloodGroup}</span>
                    </td>

                    <td>
                        ${donor.distance.toFixed(2)} km
                    </td>

                    <td>
                        ${statusHTML(donor)}
                    </td>

                    <td>
                        ${escapeHTML(donor.phone)}
                    </td>

                    <td>
                        <a class="link-button"
                            href="${whatsappURL}"
                            target="_blank"
                            rel="noopener">
                            WhatsApp ↗
                        </a>
                    </td>

                    <td>
                        <a class="link-button"
                            href="${mapURL}"
                            target="_blank"
                            rel="noopener">
                            Directions ↗
                        </a>
                    </td>

                </tr>
            `;

        }).join("");

    }

    $("#results-panel").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}

// Add sample donors for demonstration
function addSampleDonors() {

    if (localStorage.getItem(STORAGE_KEYS.donors)) {
        return;
    }

    function dateDaysAgo(days) {

        const date = new Date();

        date.setDate(date.getDate() - days);

        return date.toISOString().slice(0, 10);
    }

    donors = [

        {
            id: "sample-1",
            name: "Aarav Patil",
            phone: "919876543210",
            bloodGroup: "O+",
            lastDonation: dateDaysAgo(150),
            location: "Pune",
            lat: 18.4575,
            lng: 73.8508
        },

        {
            id: "sample-2",
            name: "Sneha Kulkarni",
            phone: "919876543211",
            bloodGroup: "A+",
            lastDonation: dateDaysAgo(110),
            location: "Pune",
            lat: 18.4620,
            lng: 73.8560
        },

        {
            id: "sample-3",
            name: "Rohan Shah",
            phone: "919876543212",
            bloodGroup: "B+",
            lastDonation: dateDaysAgo(35),
            location: "Pune",
            lat: 18.4500,
            lng: 73.8420
        },

        {
            id: "sample-4",
            name: "Meera Joshi",
            phone: "919876543213",
            bloodGroup: "O-",
            lastDonation: dateDaysAgo(210),
            location: "Pune",
            lat: 18.4700,
            lng: 73.8600
        },

        {
            id: "sample-5",
            name: "Kabir Deshmukh",
            phone: "919876543214",
            bloodGroup: "AB+",
            lastDonation: dateDaysAgo(125),
            location: "Pune",
            lat: 18.4400,
            lng: 73.8300
        }

    ];

    saveData();

}

// Start application
addSampleDonors();

renderDashboard();