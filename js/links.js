// Links out of each finding, in one table so they can be read and changed together. Keys are "topic.finding".
//
// EXPLORE: the explorer view a finding opens with "Explore further": [view, measure, lens, value].
//   view: time (Over time), rank (Ranking), groups (Groups in one place). The place chosen on the page is carried:
//   Over time compares it with India; Ranking shows its districts. A finding with no matching explorer measure
//   (report-only or one-off counts) has no entry and gets no link.
// RELATED: at most one finding on another topic, where it answers the next question this finding raises.

export const EXPLORE = {
  "schools.count": ["time", "schools", "management", "Government"],
  "schools.management": ["time", "share_of_schools", "management", "Private Unaided Recognized"],
  "schools.closures": ["groups", "share_of_schools", "school_category"],
  "schools.location": ["time", "share_of_schools", "location", "Rural"],
  "schools.medium": ["time", "share_of_schools", "medium", "English"],

  "enrolment.total": ["time", "children", "management", "Government"],
  "enrolment.management": ["time", "share_of_children", "management", "Private Unaided Recognized"],
  "enrolment.medium": ["time", "share_of_children", "medium", "English"],
  "enrolment.groups": ["groups", "share_of_children", "social_group"],
  "enrolment.cwsn": ["rank", "cwsn_pct", "management", "Government"],
  "enrolment.early": ["time", "children_pre_primary", "management", "Government"],

  "teachers.ptr": ["time", "pupil_teacher_ratio", "management", "Government"],
  "teachers.crowded": ["rank", "children_in_ptr_over_30_pct", "management", "Government"],
  "teachers.single": ["rank", "single_teacher_schools_pct", "management", "Government"],
  "teachers.groups": ["groups", "pupil_teacher_ratio", "social_group"],

  "infrastructure.have": ["rank", "schools_with_electricity_func_pct", "management", "Government"],
  "infrastructure.basics": ["rank", "schools_with_girls_toilet_func_pct", "management", "Government"],
  "infrastructure.digital": ["time", "schools_with_internet_any_pct", "management", "Government"],
  "infrastructure.cwsn": ["rank", "schools_with_ramp_pct", "management", "Government"],
  "infrastructure.management": ["groups", "schools_with_internet_any_pct", "management"],
  "infrastructure.groups": ["groups", "children_with_internet_any_pct", "social_group"],

  "progression.dropout": ["time", "dropout_s", "gender", "Girls"],
  "progression.classes": ["time", "dropout_c10", "gender", "Girls"],
  "progression.reach": ["groups", "reach12_app", "social_group"],
  "progression.gender": ["groups", "dropout_s", "gender"],
  "progression.where": ["rank", "dropout_c10", "gender", "Girls"],
};

export const RELATED = {
  "schools.count": "enrolment.total",            // fewer schools: are there fewer children?
  "schools.closures": "teachers.single",         // schools leaving and shrinking: how many are left with one teacher?
  "schools.medium": "enrolment.medium",          // more English-medium schools: how many children are in them?
  "enrolment.total": "progression.dropout",      // enrolment falling: how much of it is children leaving?
  "enrolment.management": "teachers.ptr",        // children moving to private schools: did the teachers follow?
  "enrolment.groups": "progression.gender",      // who is in which school: who gets least far?
  "enrolment.cwsn": "infrastructure.cwsn",       // CWSN in the record: can they use their school?
  "teachers.single": "infrastructure.basics",    // one-teacher schools: do they have the basics?
  "teachers.groups": "infrastructure.groups",    // fewer teachers for some children: and fewer facilities?
  "infrastructure.cwsn": "enrolment.cwsn",       // ramps and toilets: how many CWSN are enrolled, and where do they leave?
  "infrastructure.groups": "teachers.groups",    // fewer facilities for some children: and fewer teachers?
  "progression.gender": "enrolment.groups",      // who gets least far: which schools are they in?
  "progression.where": "teachers.crowded",       // where Class 10 dropout is high: are Government schools crowded there?
};
