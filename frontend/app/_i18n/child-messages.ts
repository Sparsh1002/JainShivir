import type { Locale } from "./messages";

const en = {
  parts: { child: "Child", age: "Age and class", guardian: "Parent and place" },
  addPhoto: "Add photo", changePhoto: "Change photo",
  guardian: "Parent or guardian’s name",
  gender: "Gender", genders: { male: "Male", female: "Female" },
  age: "Age: {years}", baby: "Age: under 1",
  schoolClass: "Class", nursery: "Nursery or KG", number: "Class {number}", college: "College", choose: "Choose",
  heading: "Child’s details", edit: "Edit details", place: "City", missing: "Not filled in yet",
  saved: "Details saved.", leave: "Close without saving your changes?",
  numberNote: "Only the organizer can change the mobile number. Please ask them.",
  already: "Another child here already has this name and number. Check the name and the birth date.",
  photoLater: "The child is registered, but the photo was not saved. Add it with “Edit details” in the list.",
  errors: {
    bad_request: "Check the details and try again.", invalid_guardian_name: "Check the parent or guardian’s name.",
    invalid_birth_date: "Check the birth date.", invalid_location: "Choose a state and a city in that state.",
    invalid_photo: "This photo could not be saved. Choose another one.",
  },
};

export type ChildMessages = typeof en;

export const childMessages: Record<Locale, ChildMessages> = {
  en,
  hi: {
    parts: { child: "बच्चा", age: "उम्र और कक्षा", guardian: "अभिभावक और जगह" },
    addPhoto: "फ़ोटो जोड़ें", changePhoto: "फ़ोटो बदलें",
    guardian: "माता-पिता या अभिभावक का नाम",
    gender: "लिंग", genders: { male: "पुरुष", female: "महिला" },
    age: "उम्र: {years}", baby: "उम्र: 1 साल से कम",
    schoolClass: "कक्षा", nursery: "नर्सरी या केजी", number: "कक्षा {number}", college: "कॉलेज", choose: "चुनें",
    heading: "बच्चे की जानकारी", edit: "जानकारी बदलें", place: "शहर", missing: "अभी नहीं भरा गया",
    saved: "जानकारी सहेज ली गई।", leave: "बदलाव सहेजे बिना बंद करें?",
    numberNote: "मोबाइल नंबर केवल आयोजक बदल सकते हैं। कृपया उनसे कहें।",
    already: "इसी नाम और नंबर का एक और बच्चा यहाँ पहले से है। नाम और जन्म तिथि जाँचें।",
    photoLater: "बच्चे का पंजीकरण हो गया, पर फ़ोटो नहीं सहेजी जा सकी। सूची में “जानकारी बदलें” से फ़ोटो जोड़ें।",
    errors: {
      bad_request: "जानकारी जाँचकर फिर कोशिश करें।", invalid_guardian_name: "माता-पिता या अभिभावक का नाम जाँचें।",
      invalid_birth_date: "जन्म तिथि जाँचें।", invalid_location: "राज्य और उसी राज्य का शहर चुनें।",
      invalid_photo: "यह फ़ोटो नहीं सहेजी जा सकी। दूसरी फ़ोटो चुनें।",
    },
  },
  hinglish: {
    parts: { child: "Bachcha", age: "Umar aur class", guardian: "Parent aur jagah" },
    addPhoto: "Photo jodein", changePhoto: "Photo badlein",
    guardian: "Parent ya guardian ka naam",
    gender: "Gender", genders: { male: "Male", female: "Female" },
    age: "Umar: {years}", baby: "Umar: 1 saal se kam",
    schoolClass: "Class", nursery: "Nursery ya KG", number: "Class {number}", college: "College", choose: "Chunein",
    heading: "Bachche ki details", edit: "Details badlein", place: "City", missing: "Abhi nahi bhara gaya",
    saved: "Details save ho gayi.", leave: "Badlaav save kiye bina band karein?",
    numberNote: "Mobile number sirf organizer badal sakte hain. Please unse kahein.",
    already: "Isi naam aur number ka ek aur bachcha yahan pehle se hai. Naam aur birth date check karein.",
    photoLater: "Bachcha register ho gaya, par photo save nahi hui. List mein “Details badlein” se photo jodein.",
    errors: {
      bad_request: "Details check karke phir try karein.", invalid_guardian_name: "Parent ya guardian ka naam check karein.",
      invalid_birth_date: "Birth date check karein.", invalid_location: "State aur usi state ki city chunein.",
      invalid_photo: "Yeh photo save nahi ho saki. Doosri photo chunein.",
    },
  },
};
