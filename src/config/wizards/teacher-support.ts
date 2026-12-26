import { createGenericBookingWizard, notesField } from "./shared";

export const teacherSupportWizard = createGenericBookingWizard("teacher-support", {
  extraDetailsFields: [
    {
      name: "applicantType",
      type: "select",
      label: "I am a",
      required: true,
      options: [
        { value: "teacher", label: "Teacher" },
        { value: "school", label: "School" },
      ],
    },
    {
      name: "helpNeeded",
      type: "multiselect",
      label: "What do you need help with?",
      options: [
        { value: "document_check", label: "Document check" },
        { value: "degree_legalization", label: "Degree legalization" },
        { value: "teaching_permit", label: "Teaching permit & license" },
        { value: "visa_work_permit", label: "Visa & work permit" },
        { value: "tefl", label: "TEFL course" },
        { value: "toeic_ielts", label: "TOEIC or IELTS" },
        { value: "job_placement", label: "Job placement" },
        { value: "not_sure", label: "Not sure" },
      ],
    },
    notesField,
  ],
  documentsDescription:
    "Upload your passport and the genuine education documents you hold, if available. Metadata is saved now; file storage may be completed later.",
});
