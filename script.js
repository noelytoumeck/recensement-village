const STORAGE_KEYS = {
  users: "villageUsers",
  households: "villageHouseholds",
  residents: "villageResidents",
  currentUser: "villageCurrentUser"
};

const roleConfig = {
  admin: { label: "Admin", permissions: ["dashboard", "census", "reader", "admin", "users"] },
  chef: { label: "Chef de village", permissions: ["dashboard", "census", "reader"] },
  agent: { label: "Agent recenseur", permissions: ["dashboard", "census", "resident-management"] },
  lecteur: { label: "Lecteur", permissions: ["dashboard", "reader"] },
  habitant: { label: "Habitant", permissions: ["dashboard", "reader", "household", "individual"] }
};

const rolePasswords = {
  admin: "admin2026",
  chef: "chef2026",
  agent: "agent2026",
  habitant: "habitant2026"
};

let users = JSON.parse(localStorage.getItem(STORAGE_KEYS.users) || "null");
let households = JSON.parse(localStorage.getItem(STORAGE_KEYS.households) || "null");
let residents = JSON.parse(localStorage.getItem(STORAGE_KEYS.residents) || "null");
let currentUser = null;
let tempMembers = [];
let editingResidentId = null;

function getStoredCurrentUser() {
  const stored = sessionStorage.getItem(STORAGE_KEYS.currentUser) || localStorage.getItem(STORAGE_KEYS.currentUser);
  return stored ? JSON.parse(stored) : null;
}

function saveCurrentUser(user) {
  currentUser = user;
  if (user) {
    sessionStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(user));
    localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify(user));
  } else {
    sessionStorage.removeItem(STORAGE_KEYS.currentUser);
    localStorage.removeItem(STORAGE_KEYS.currentUser);
  }
}

function clearCurrentUser() {
  saveCurrentUser(null);
}

function saveUsers() {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

function saveHouseholds() {
  localStorage.setItem(STORAGE_KEYS.households, JSON.stringify(households));
}

function saveResidents() {
  localStorage.setItem(STORAGE_KEYS.residents, JSON.stringify(residents));
}

function ensureSeedData() {
  if (!Array.isArray(users)) {
    users = [];
  }

  if (!users.length) {
    users = [
      { id: 1, fullName: "Administrateur", username: "admin", email: "admin@village.com", password: "admin2026", role: "admin", permissions: { dashboard: true, census: true, reader: true, admin: true, users: true } },
      { id: 2, fullName: "Chef de village", username: "chef", email: "chef@village.com", password: "chef2026", role: "chef", permissions: { dashboard: true, census: true, reader: true, admin: false, users: false } },
      { id: 3, fullName: "Agent recenseur", username: "agent", email: "agent@village.com", password: "agent2026", role: "agent", permissions: { dashboard: true, census: true, reader: false, admin: false, users: false } },
      { id: 4, fullName: "Lecteur", username: "lecteur", email: "lecteur@village.com", password: "lecteur2026", role: "lecteur", permissions: { dashboard: true, census: false, reader: true, admin: false, users: false } },
      { id: 5, fullName: "Habitant", username: "habitant", email: "habitant@village.com", password: "habitant2026", role: "habitant", permissions: { dashboard: true, census: true, reader: true, household: true, individual: true } }
    ];
    saveUsers();
  } else {
    const hasHabitantUser = users.some((user) => String(user.role || "").toLowerCase() === "habitant");
    if (!hasHabitantUser) {
      users.push({ id: Date.now(), fullName: "Habitant", username: "habitant", email: "habitant@village.com", password: "habitant2026", role: "habitant", permissions: { dashboard: true, census: true, reader: true, household: true, individual: true } });
      saveUsers();
    }
  }

  const hasDefaultHouseholds = Array.isArray(households) && households.length === 1 && households[0]?.code === "M-001" && households[0]?.headName === "Moussa Diop";
  const hasDefaultResidents = Array.isArray(residents) && residents.length === 2 && residents[0]?.prenom === "Moussa" && residents[1]?.prenom === "Awa";

  if (!Array.isArray(households) || households === null) {
    households = [];
    saveHouseholds();
  } else if (hasDefaultHouseholds) {
    households = [];
    saveHouseholds();
  }

  if (!Array.isArray(residents) || residents === null) {
    residents = [];
    saveResidents();
  } else if (hasDefaultResidents) {
    residents = [];
    saveResidents();
  }
}

function renderAuthControls() {
  const topbarActions = document.querySelector(".topbar-actions");
  if (!topbarActions) return;

  let authButton = document.getElementById("authNavButton");
  if (!authButton) {
    authButton = document.createElement("button");
    authButton.id = "authNavButton";
    authButton.className = "secondary";
    topbarActions.appendChild(authButton);
  }

  authButton.textContent = currentUser ? "Déconnexion" : "Connexion";
  authButton.onclick = currentUser ? handleLogout : () => {
    window.location.href = "login.html";
  };
}

function showLoginRequired() {
  if (document.body.dataset.page === "login") return;
  window.location.href = "login.html";
}

function renderHomePage() {
  const publicStats = document.getElementById("publicStats");
  const agePyramid = document.getElementById("agePyramid");
  const serviceStats = document.getElementById("serviceStats");

  if (!publicStats || !agePyramid || !serviceStats) return;

  const totalHouseholds = households.length;
  const totalPersons = residents.length;
  const men = residents.filter((r) => r.sexe === "Homme").length;
  const women = residents.filter((r) => r.sexe === "Femme").length;
  const withoutWater = households.filter((h) => h.waterAccess === "Non").length;
  const withoutElectricity = households.filter((h) => h.electricityAccess === "Non").length;
  const averageAge = totalPersons
    ? Math.round(residents.reduce((sum, r) => sum + Number(r.age || 0), 0) / totalPersons)
    : 0;
  const waterCoverage = totalHouseholds ? Math.round(((totalHouseholds - withoutWater) / totalHouseholds) * 100) : 0;
  const electricityCoverage = totalHouseholds ? Math.round(((totalHouseholds - withoutElectricity) / totalHouseholds) * 100) : 0;
  const menPercent = totalPersons ? Math.round((men / totalPersons) * 100) : 0;
  const womenPercent = totalPersons ? Math.round((women / totalPersons) * 100) : 0;

  publicStats.innerHTML = `
    <div class="stat-card">
      <div class="stat-title">Ménages</div>
      <strong>${totalHouseholds}</strong>
      <div class="stat-sub">${totalHouseholds} foyers enregistrés</div>
    </div>
    <div class="stat-card">
      <div class="stat-title">Population</div>
      <strong>${totalPersons}</strong>
      <div class="stat-sub">${menPercent}% hommes • ${womenPercent}% femmes</div>
    </div>
    <div class="stat-card">
      <div class="stat-title">Hommes / Femmes</div>
      <strong>${men} / ${women}</strong>
      <div class="stat-sub">Répartition par sexe</div>
    </div>
    <div class="stat-card">
      <div class="stat-title">Âge moyen</div>
      <strong>${averageAge} ans</strong>
      <div class="stat-sub">Âge moyen de la population</div>
    </div>
  `;

  serviceStats.innerHTML = `
    <div class="service-item"><strong>Eau potable</strong><div>${totalHouseholds - withoutWater} ménages avec accès (${waterCoverage}%)</div></div>
    <div class="service-item"><strong>Électricité</strong><div>${totalHouseholds - withoutElectricity} ménages avec accès (${electricityCoverage}%)</div></div>
    <div class="service-item"><strong>Ménages sans eau</strong><div>${withoutWater} ménages</div></div>
    <div class="service-item"><strong>Ménages sans électricité</strong><div>${withoutElectricity} ménages</div></div>
  `;

  const ageGroups = [
    { label: "0-17", men: 0, women: 0 },
    { label: "18-35", men: 0, women: 0 },
    { label: "36-60", men: 0, women: 0 },
    { label: "60+", men: 0, women: 0 }
  ];

  residents.forEach((r) => {
    const age = Number(r.age);
    let group;
    if (age <= 17) group = ageGroups[0];
    else if (age <= 35) group = ageGroups[1];
    else if (age <= 60) group = ageGroups[2];
    else group = ageGroups[3];
    if (r.sexe === "Homme") group.men += 1;
    else group.women += 1;
  });

  agePyramid.innerHTML = ageGroups.map((g) => `
    <div class="age-row">
      <strong>${g.label}</strong>
      <div class="age-bar"><span class="bar male" style="width:${Math.max(6, g.men * 10)}%"></span></div>
      <div class="age-bar"><span class="bar female" style="width:${Math.max(6, g.women * 10)}%"></span></div>
    </div>
    <div class="age-row compact">
      <span></span>
      <span class="age-label">H: ${g.men}</span>
      <span class="age-label">F: ${g.women}</span>
    </div>
  `).join("");
}

function renderMembers() {
  const memberList = document.getElementById("memberList");
  if (!memberList) return;
  memberList.innerHTML = tempMembers.length
    ? tempMembers.map((m, index) => `
        <div class="member-item">
          <strong>${m.name}</strong>
          <span>${m.age} ans • ${m.gender} • ${m.relation}</span>
          <button type="button" data-remove-member="${index}">Retirer</button>
        </div>
      `).join("")
    : '<p class="hint">Aucun membre ajouté pour le moment.</p>';
}

function renderResidents() {
  const container = document.getElementById("residentTable");
  if (!container) return;
  const query = document.getElementById("residentSearch")?.value?.toLowerCase() || "";
  const filtered = residents.filter((r) => `${r.nom} ${r.prenom} ${r.quartier} ${r.profession}`.toLowerCase().includes(query));
  container.innerHTML = `
    <table>
      <thead>
        <tr><th>Nom</th><th>Prénom</th><th>Âge</th><th>Sexe</th><th>Quartier</th><th>Téléphone</th><th>Profession</th><th>Actions</th></tr>
      </thead>
      <tbody>
        ${filtered.map((r) => `
          <tr>
            <td>${r.nom}</td>
            <td>${r.prenom}</td>
            <td>${r.age}</td>
            <td>${r.sexe}</td>
            <td>${r.quartier}</td>
            <td>${r.telephone || "-"}</td>
            <td>${r.profession || "-"}</td>
            <td>
              <button type="button" data-edit-resident="${r.id}">Modifier</button>
              <button type="button" data-delete-resident="${r.id}" class="secondary">Supprimer</button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderHouseholds() {
  const container = document.getElementById("householdTable");
  if (!container) return;
  container.innerHTML = `
    <table>
      <thead>
        <tr><th>Code</th><th>Chef</th><th>Adresse</th><th>Personnes</th><th>Eau</th><th>Électricité</th></tr>
      </thead>
      <tbody>
        ${households.map((h) => `<tr><td>${h.code}</td><td>${h.headName}</td><td>${h.address}</td><td>${h.members.length}</td><td>${h.waterAccess}</td><td>${h.electricityAccess}</td></tr>`).join("")}
      </tbody>
    </table>
  `;
}

function isAgentUser() {
  return currentUser?.role === "agent";
}

function isReaderUser() {
  return currentUser?.role === "lecteur";
}

function isHabitantUser() {
  return currentUser?.role === "habitant";
}

function canManageResidents() {
  return ["admin", "chef", "agent"].includes(currentUser?.role);
}

function canAccessRecensement() {
  return ["admin", "chef", "agent", "habitant"].includes(currentUser?.role);
}

function canFillHouseholdForms() {
  return ["admin", "chef", "agent"].includes(currentUser?.role);
}

function getRoleLandingPage(role) {
  return role === "lecteur" ? "habitants.html" : "recensement.html";
}

function applyRoleBasedNavigation() {
  const navLinks = document.querySelectorAll(".nav-btn");
  navLinks.forEach((link) => {
    const href = link.getAttribute("href");
    if (!href) return;

    if (href === "login.html") {
      link.classList.toggle("hidden", true);
      return;
    }

    if (href === "recensement.html") {
      link.classList.toggle("hidden", !canAccessRecensement());
      return;
    }

    if (href === "habitants.html") {
      link.classList.toggle("hidden", false);
    }
  });
}

function renderResidentsDirectoryPage() {
  const container = document.getElementById("residentDirectoryTable");
  const searchInput = document.getElementById("residentDirectorySearch");
  const addCard = document.getElementById("residentActions");
  const query = searchInput?.value?.toLowerCase() || "";
  const filtered = residents.filter((r) => `${r.nom} ${r.prenom} ${r.quartier} ${r.profession}`.toLowerCase().includes(query));

  if (addCard) {
    addCard.classList.toggle("hidden", !canManageResidents());
  }

  if (!container) return;
  container.innerHTML = `
    <table>
      <thead>
        <tr><th>Nom</th><th>Prénom</th><th>Âge</th><th>Sexe</th><th>Quartier</th><th>Téléphone</th><th>Profession</th></tr>
      </thead>
      <tbody>
        ${filtered.map((r) => `
          <tr>
            <td>${r.nom}</td>
            <td>${r.prenom}</td>
            <td>${r.age}</td>
            <td>${r.sexe}</td>
            <td>${r.quartier}</td>
            <td>${r.telephone || "-"}</td>
            <td>${r.profession || "-"}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderRecensementPage() {
  const welcomeText = document.getElementById("welcomeText");
  const dashboardSummary = document.getElementById("dashboardSummary");
  const sessionBadge = document.getElementById("sessionBadge");
  const logoutBtn = document.getElementById("logoutBtn");
  const residentAddCard = document.getElementById("residentAddCard");
  const maritalCard = document.getElementById("maritalStatusCard");
  const maritalStatus = document.getElementById("maritalStatus");
  const householdForm = document.getElementById("householdForm");
  const memberForm = document.getElementById("memberForm");
  const restrictionMessage = document.getElementById("maritalRestrictionMessage");

  if (sessionBadge) {
    sessionBadge.textContent = currentUser ? `${currentUser.fullName} • ${roleConfig[currentUser.role]?.label || currentUser.role}` : "Non connecté";
  }
  if (logoutBtn) {
    logoutBtn.classList.toggle("hidden", !currentUser);
  }
  if (welcomeText) {
    welcomeText.textContent = currentUser
      ? `Bienvenue ${currentUser.fullName}. ${isHabitantUser() ? "Vous pouvez renseigner votre fiche de ménage et votre fiche individuelle après validation de votre situation matrimoniale." : "Vous pouvez enregistrer les ménages et les habitants."}`
      : "Veuillez vous connecter pour continuer.";
  }
  if (residentAddCard) {
    residentAddCard.classList.toggle("hidden", !canManageResidents());
  }
  if (maritalCard) {
    maritalCard.classList.toggle("hidden", !isHabitantUser());
  }

  if (maritalStatus && currentUser?.role === "habitant") {
    maritalStatus.value = currentUser.maritalStatus || "";
  }

  const canUseForms = canFillHouseholdForms();
  if (householdForm) {
    householdForm.classList.toggle("disabled-form", !canUseForms);
    householdForm.querySelectorAll("input, select, button").forEach((field) => {
      field.disabled = !canUseForms;
    });
  }
  if (memberForm) {
    memberForm.classList.toggle("disabled-form", !canUseForms);
    memberForm.querySelectorAll("input, select, button").forEach((field) => {
      field.disabled = !canUseForms;
    });
  }
  if (restrictionMessage) {
    restrictionMessage.classList.toggle("hidden", canUseForms || !isHabitantUser());
  }
  if (dashboardSummary) {
    dashboardSummary.innerHTML = `
      <div class="stat-card"><div class="stat-title">Ménages</div><strong>${households.length}</strong></div>
      <div class="stat-card"><div class="stat-title">Habitants</div><strong>${residents.length}</strong></div>
      <div class="stat-card"><div class="stat-title">Membres ajoutés</div><strong>${tempMembers.length}</strong></div>
      <div class="stat-card"><div class="stat-title">Profil</div><strong>${currentUser?.role || "Visiteur"}</strong></div>
    `;
  }

  renderMembers();
  renderResidents();
  renderHouseholds();
  resetResidentForm();
}

function resetResidentForm() {
  const form = document.getElementById("residentForm");
  if (!form) return;
  form.reset();
  editingResidentId = null;
  const submitBtn = document.getElementById("residentSubmitBtn");
  if (submitBtn) submitBtn.textContent = "Enregistrer l’habitant";
}

function handleHouseholdSubmit(event) {
  event.preventDefault();
  const householdForm = document.getElementById("householdForm");
  const memberForm = document.getElementById("memberForm");

  if (!canFillHouseholdForms()) {
    alert("Vous n’avez pas les droits nécessaires pour enregistrer une fiche de ménage.");
    return;
  }

  if (isHabitantUser() && currentUser?.maritalStatus !== "Marié(e)") {
    alert("La fiche de ménage est accessible uniquement après validation de votre situation matrimoniale comme marié(e).");
    return;
  }

  if (tempMembers.length === 0) {
    alert("Ajoutez au moins un membre avant d'enregistrer le ménage.");
    return;
  }

  const household = {
    id: Date.now(),
    code: document.getElementById("householdCode").value.trim(),
    headName: document.getElementById("headName").value.trim(),
    address: document.getElementById("address").value.trim(),
    waterAccess: document.getElementById("waterAccess").value,
    electricityAccess: document.getElementById("electricityAccess").value,
    householdType: document.getElementById("householdType").value,
    phoneNumber: document.getElementById("phoneNumber").value.trim(),
    createdAt: new Date().toLocaleDateString("fr-FR"),
    members: tempMembers
  };

  households.unshift(household);
  saveHouseholds();
  householdForm.reset();
  memberForm.reset();
  tempMembers = [];
  renderMembers();
  renderHomePage();
  renderRecensementPage();
  alert("Ménage enregistré avec succès.");
}

function handleMemberAdd() {
  const form = document.getElementById("memberForm");
  if (!form) return;

  if (!canFillHouseholdForms()) {
    alert("Vous n’avez pas les droits suffisants pour enregistrer une fiche individuelle.");
    return;
  }

  if (isHabitantUser() && currentUser?.maritalStatus !== "Marié(e)") {
    alert("La fiche individuelle devient disponible après validation de votre statut matrimonial comme marié(e).");
    return;
  }

  const member = {
    name: document.getElementById("memberName").value.trim(),
    age: document.getElementById("memberAge").value,
    gender: document.getElementById("memberGender").value,
    relation: document.getElementById("memberRelation").value.trim()
  };

  if (!member.name || !member.age || !member.relation) {
    alert("Remplissez les informations du membre.");
    return;
  }

  tempMembers.push(member);
  form.reset();
  renderMembers();
  renderRecensementPage();
}

function handleResidentSubmit(event) {
  event.preventDefault();

  if (!canManageResidents()) {
    alert("Seul l’agent recenseur peut ajouter ou modifier un habitant.");
    return;
  }

  const resident = {
    id: editingResidentId || Date.now(),
    nom: document.getElementById("residentNom").value.trim(),
    prenom: document.getElementById("residentPrenom").value.trim(),
    age: Number(document.getElementById("residentAge").value),
    sexe: document.getElementById("residentSexe").value,
    quartier: document.getElementById("residentQuartier").value.trim(),
    telephone: document.getElementById("residentTelephone").value.trim(),
    profession: document.getElementById("residentProfession").value.trim()
  };

  if (!resident.nom || !resident.prenom || !resident.age || !resident.sexe || !resident.quartier) {
    alert("Veuillez remplir les champs obligatoires.");
    return;
  }

  if (editingResidentId) {
    residents = residents.map((item) => (item.id === editingResidentId ? resident : item));
  } else {
    residents.push(resident);
  }

  saveResidents();
  resetResidentForm();
  renderResidents();
  renderRecensementPage();
  alert("Habitant enregistré avec succès.");
}

function handleResidentActions(event) {
  if (!canManageResidents()) return;

  const button = event.target;
  if (button.dataset.editResident) {
    const target = residents.find((r) => r.id === Number(button.dataset.editResident));
    if (!target) return;
    editingResidentId = target.id;
    document.getElementById("residentNom").value = target.nom;
    document.getElementById("residentPrenom").value = target.prenom;
    document.getElementById("residentAge").value = target.age;
    document.getElementById("residentSexe").value = target.sexe;
    document.getElementById("residentQuartier").value = target.quartier;
    document.getElementById("residentTelephone").value = target.telephone || "";
    document.getElementById("residentProfession").value = target.profession || "";
    document.getElementById("residentSubmitBtn").textContent = "Mettre à jour";
  }

  if (button.dataset.deleteResident) {
    residents = residents.filter((r) => r.id !== Number(button.dataset.deleteResident));
    saveResidents();
    renderResidents();
    renderRecensementPage();
  }
}

function setLoginMode(mode) {
  const extraFields = document.getElementById("extraFields");
  const modeHint = document.getElementById("modeHint");
  const buttons = document.querySelectorAll(".mode-btn");
  const sexInput = document.getElementById("sex");
  const profileInput = document.getElementById("profile");

  buttons.forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  if (extraFields) {
    extraFields.classList.toggle("hidden", mode !== "new");
  }

  if (sexInput) {
    sexInput.required = mode === "new";
  }

  if (profileInput) {
    profileInput.required = mode === "new";
  }

  if (modeHint) {
    modeHint.textContent = mode === "new"
      ? "Créez un nouveau profil avec votre nom, votre email et votre mot de passe."
      : "Pour un compte déjà enregistré, entrez simplement votre nom, votre email et votre mot de passe.";
  }
}

function handleLogin(event) {
  event.preventDefault();
  const fullNameInput = document.getElementById("fullName");
  const sexInput = document.getElementById("sex");
  const profileInput = document.getElementById("profile");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");

  const fullName = (fullNameInput?.value || "").trim();
  const sex = sexInput?.value || "";
  const profile = (profileInput?.value || "").trim().toLowerCase();
  const email = (emailInput?.value || "").trim().toLowerCase();
  const password = passwordInput?.value || "";
  const mode = document.querySelector(".mode-btn.active")?.dataset.mode || "new";

  if (!fullName || !email || !password) {
    alert("Veuillez remplir votre nom complet, votre adresse email et votre mot de passe.");
    return;
  }

  if (mode === "existing") {
    const existingUser = users.find((u) => {
      const sameName = String(u.fullName || "").trim().toLowerCase() === fullName.toLowerCase();
      const sameEmail = String(u.email || "").trim().toLowerCase() === email;
      return sameName || sameEmail;
    });

    if (!existingUser) {
      alert("Aucun compte trouvé. Utilisez l’option Nouveau compte pour créer un profil.");
      return;
    }

    if (String(existingUser.password || "") !== String(password)) {
      alert("Mot de passe incorrect pour ce compte.");
      return;
    }

    currentUser = { ...existingUser };
  } else {
    if (!profile) {
      alert("Veuillez sélectionner un profil.");
      return;
    }

    if (profile === "lecteur") {
      const existingReader = users.find((u) => {
        const sameRole = String(u.role || "").toLowerCase() === "lecteur";
        const sameName = String(u.fullName || "").trim().toLowerCase() === fullName.toLowerCase();
        const sameEmail = String(u.email || "").trim().toLowerCase() === email;
        return sameRole && (sameName || sameEmail);
      });

      if (existingReader) {
        if (String(existingReader.password || "") !== String(password)) {
          alert("Mot de passe incorrect pour ce lecteur.");
          return;
        }
        currentUser = { ...existingReader };
      } else {
        const newUser = {
          id: Date.now(),
          fullName,
          username: email.split("@")[0],
          email,
          password,
          role: "lecteur",
          sex,
          permissions: roleConfig.lecteur?.permissions || []
        };
        users.push(newUser);
        saveUsers();
        currentUser = { ...newUser };
      }
    } else {
      const expectedPassword = rolePasswords[profile];
      const normalizedPassword = String(password).trim().toLowerCase();
      const normalizedExpectedPassword = String(expectedPassword || "").trim().toLowerCase();

      if (!expectedPassword) {
        alert("Profil non reconnu.");
        return;
      }

      if (normalizedPassword !== normalizedExpectedPassword) {
        alert(`Mot de passe incorrect pour ${roleConfig[profile]?.label || profile}.`);
        return;
      }

      const existingUser = users.find((u) => String(u.email || "").trim().toLowerCase() === email);
      if (existingUser) {
        currentUser = { ...existingUser };
      } else {
        const newUser = {
          id: Date.now(),
          fullName,
          username: email.split("@")[0],
          email,
          password,
          role: profile,
          sex,
          permissions: roleConfig[profile]?.permissions || []
        };
        users.push(newUser);
        saveUsers();
        currentUser = { ...newUser };
      }
    }
  }

  saveCurrentUser(currentUser);
  if (fullNameInput) fullNameInput.value = "";
  if (sexInput) sexInput.value = "";
  if (profileInput) profileInput.value = "";
  if (emailInput) emailInput.value = "";
  if (passwordInput) passwordInput.value = "";
  window.location.href = getRoleLandingPage(currentUser?.role);
}

function handleDirectoryResidentSubmit(event) {
  event.preventDefault();

  if (!canManageResidents()) {
    alert("Seul l’agent recenseur peut ajouter un habitant.");
    return;
  }

  const resident = {
    id: Date.now(),
    nom: document.getElementById("residentNom").value.trim(),
    prenom: document.getElementById("residentPrenom").value.trim(),
    age: Number(document.getElementById("residentAge").value),
    sexe: document.getElementById("residentSexe").value,
    quartier: document.getElementById("residentQuartier").value.trim(),
    telephone: document.getElementById("residentTelephone").value.trim(),
    profession: document.getElementById("residentProfession").value.trim()
  };

  if (!resident.nom || !resident.prenom || !resident.age || !resident.sexe || !resident.quartier) {
    alert("Veuillez remplir les champs obligatoires.");
    return;
  }

  residents.push(resident);
  saveResidents();
  document.getElementById("residentDirectoryForm").reset();
  renderResidentsDirectoryPage();
  renderRecensementPage();
  alert("Habitant enregistré avec succès.");
}

function handleLogout() {
  clearCurrentUser();
  window.location.href = "login.html";
}

function handleMaritalStatusChange(event) {
  if (!isHabitantUser()) return;
  currentUser = { ...(currentUser || {}), maritalStatus: event.target.value };
  saveCurrentUser(currentUser);
  renderRecensementPage();
}

function attachRecensementEvents() {
  const householdForm = document.getElementById("householdForm");
  const addMemberBtn = document.getElementById("addMemberBtn");
  const residentForm = document.getElementById("residentForm");
  const cancelResidentEdit = document.getElementById("cancelResidentEdit");
  const residentSearch = document.getElementById("residentSearch");
  const residentTable = document.getElementById("residentTable");
  const memberList = document.getElementById("memberList");
  const logoutBtn = document.getElementById("logoutBtn");
  const maritalStatus = document.getElementById("maritalStatus");

  if (householdForm) householdForm.addEventListener("submit", handleHouseholdSubmit);
  if (addMemberBtn) addMemberBtn.addEventListener("click", handleMemberAdd);
  if (residentForm) residentForm.addEventListener("submit", handleResidentSubmit);
  if (cancelResidentEdit) cancelResidentEdit.addEventListener("click", resetResidentForm);
  if (residentSearch) residentSearch.addEventListener("input", renderResidents);
  if (residentTable) residentTable.addEventListener("click", handleResidentActions);
  if (maritalStatus) maritalStatus.addEventListener("change", handleMaritalStatusChange);
  if (memberList) memberList.addEventListener("click", (event) => {
    const button = event.target;
    if (button.dataset.removeMember) {
      tempMembers.splice(Number(button.dataset.removeMember), 1);
      renderMembers();
      renderRecensementPage();
    }
  });
  if (logoutBtn) logoutBtn.addEventListener("click", handleLogout);
}

function attachLoginEvents() {
  const loginForm = document.getElementById("loginForm");
  const modeButtons = document.querySelectorAll(".mode-btn");

  if (loginForm) loginForm.addEventListener("submit", handleLogin);
  modeButtons.forEach((button) => {
    button.addEventListener("click", () => setLoginMode(button.dataset.mode));
  });
  setLoginMode("new");
}

function attachResidentsDirectoryEvents() {
  const form = document.getElementById("residentDirectoryForm");
  const searchInput = document.getElementById("residentDirectorySearch");

  if (form) form.addEventListener("submit", handleDirectoryResidentSubmit);
  if (searchInput) searchInput.addEventListener("input", renderResidentsDirectoryPage);
}

function init() {
  ensureSeedData();
  currentUser = getStoredCurrentUser();
  const page = document.body.dataset.page;

  renderAuthControls();
  applyRoleBasedNavigation();

  if (page === "home") {
    if (!currentUser) {
      window.location.href = "login.html";
      return;
    }
    renderHomePage();
    return;
  }

  if (page === "login") {
    attachLoginEvents();
    if (currentUser) {
      window.location.href = getRoleLandingPage(currentUser.role);
    }
    return;
  }

  if (page === "recensement") {
    if (!currentUser) {
      showLoginRequired();
      return;
    }
    if (!canAccessRecensement()) {
      window.location.href = getRoleLandingPage(currentUser.role);
      return;
    }
    attachRecensementEvents();
    renderRecensementPage();
    return;
  }

  if (page === "residents") {
    if (!currentUser) {
      showLoginRequired();
      return;
    }
    attachResidentsDirectoryEvents();
    renderResidentsDirectoryPage();
  }
}

document.addEventListener("DOMContentLoaded", init);