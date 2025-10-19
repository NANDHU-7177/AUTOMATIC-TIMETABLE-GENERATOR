

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const firestore = firebase.firestore();
const timetableDocRef = firestore.collection('timetables').doc('mainSchedule');

// Define the timetable object
let timetable = {
  "9AM": { "Monday": "", "Tuesday": "", "Wednesday": "", "Thursday": "", "Friday": "" },
  "10AM": { "Monday": "", "Tuesday": "", "Wednesday": "", "Thursday": "", "Friday": "" },
  "11AM": { "Monday": "", "Tuesday": "", "Wednesday": "", "Thursday": "", "Friday": "" },
  "12PM": { "Monday": "", "Tuesday": "", "Wednesday": "", "Thursday": "", "Friday": "" }
};

// Get references to DOM elements
const btnAdd = document.getElementById("addClassBtn");
const btnAuto = document.getElementById("autoFillBtn");
const inputCourse = document.getElementById("courseName");
const inputProfessor = document.getElementById("professor");
const selectDay = document.getElementById("day");
const selectTime = document.getElementById("timeSlot");

// Load timetable from Firebase on load
window.onload = async () => {
  await loadTimetable();
  updateTable();
}

// Add class button click handler
btnAdd.onclick = async () => {
  const course = inputCourse.value.trim();
  const professor = inputProfessor.value.trim();
  const day = selectDay.value;
  const time = selectTime.value;

  if (!course || !professor) {
    alert("Please fill in course and professor");
    return;
  }

  if (timetable[time][day]) {
    alert("Slot already occupied");
    return;
  }

  // Save class to timetable object
  timetable[time][day] = `${course}\nProf: ${professor}`;
  updateTable();

  // Save to Firebase
  await saveTimetable();

  // Reset input
  inputCourse.value = "";
  inputProfessor.value = "";
  inputCourse.focus();
};

// Auto schedule classes heuristically
btnAuto.onclick = () => {
  const classes = [
    { course: "Math", prof: "Dr. A" },
    { course: "Physics", prof: "Dr. B" },
    { course: "Chemistry", prof: "Dr. C" },
    { course: "Biology", prof: "Dr. D" }
  ];
  heuristicAutoSchedule(classes);
};

// Helper: check conflicts for professor
function checkConflictsForProfessor(prof, day, time) {
  for (const t in timetable) {
    for (const d in timetable[t]) {
      if (
        (t === time && d !== day && timetable[t][d].includes(prof)) ||
        (d === day && t !== time && timetable[t][d].includes(prof))
      ) {
        return true;
      }
    }
  }
  return false;
}

// Update table display based on timetable object
function updateTable() {
  const timeRows = { "9AM": 1, "10AM": 2, "11AM": 3, "12PM": 4 };
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  for (const t in timeRows) {
    const rowIdx = timeRows[t];
    for (let dIdx = 0; dIdx < days.length; dIdx++) {
      const cell = document.querySelector(`#timetable tbody tr:nth-child(${rowIdx}) td[data-day="${days[dIdx]}"]`);
      if (cell) {
        cell.textContent = timetable[t][days[dIdx]];
        if (cell.textContent !== "") {
          cell.classList.add("occupied");
          cell.classList.remove("empty");
        } else {
          cell.classList.remove("occupied");
          cell.classList.add("empty");
        }
      }
    }
  }
}

// Logic to heuristically assign classes to reduce gaps
function heuristicAutoSchedule(classes) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const times = ["9AM", "10AM", "11AM", "12PM"];

  classes.forEach(({course, prof}) => {
    let bestSlot = null;
    let bestScore = -1;
    for (const day of days) {
      for (const time of times) {
        if (
          !timetable[time][day] &&
          !checkConflictsForProfessor(prof, day, time)
        ) {
          // Score based on adjacency
          const score = slotScore(time, day);
          if (score > bestScore) {
            bestScore = score;
            bestSlot = {time, day};
          }
        }
      }
    }
    if (bestSlot) {
      timetable[bestSlot.time][bestSlot.day] = `${course}\nProf: ${prof}`;
    }
  });
  updateTable();
}

// Compute adjacency score
function slotScore(time, day) {
  const timeOrder = ["9AM", "10AM", "11AM", "12PM"];
  const idx = timeOrder.indexOf(time);
  let score = 0;
  if (idx > 0 && timetable[timeOrder[idx - 1]][day]) score++;
  if (idx < timeOrder.length - 1 && timetable[timeOrder[idx + 1]][day]) score++;
  return score;
}

// Save timetable to Firestore
async function saveTimetable() {
  try {
    await timetableDocRef.set({ schedule: timetable });
    console.log("Saved timetable");
  } catch (err) {
    console.log("Error saving:", err);
  }
}

// Load timetable from Firestore
async function loadTimetable() {
  try {
    const doc = await timetableDocRef.get();
    if (doc.exists) {
      timetable = doc.data().schedule;
    }
  } catch (err) {
    console.log("Failed to load timetable");
  }
}
