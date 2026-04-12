import { MedicalRecord, Prescription } from "../types";

export interface RNDSResponse {
  success: boolean;
  documentId?: string;
  error?: string;
  fhirPayload?: any;
}

export const RNDSService = {
  /**
   * Simulates the submission of a medical record to RNDS (Rede Nacional de Dados de Saúde).
   * In a real scenario, this would map the data to HL7 FHIR and send it via OAuth2.
   */
  syncMedicalRecord: async (record: MedicalRecord): Promise<RNDSResponse> => {
    try {
      // Simulate HL7 FHIR Mapping (Composition Resource)
      const fhirComposition = {
        resourceType: "Composition",
        status: "final",
        type: {
          coding: [{ system: "http://loinc.org", code: "11488-4", display: "Consultation note" }]
        },
        subject: { reference: `Patient/${record.patientUid}` },
        date: new Date().toISOString(),
        author: [{ reference: `Practitioner/${record.doctorId}`, display: record.doctorName }],
        title: "Sumário de Consulta - IDMedic",
        section: [
          {
            title: "Anamnese",
            text: { status: "generated", div: `<div>${record.anamnesis}</div>` }
          },
          {
            title: "Diagnóstico",
            text: { status: "generated", div: `<div>${record.diagnosis}</div>` }
          }
        ]
      };

      console.log('Mapping to RNDS FHIR:', fhirComposition);

      // Simulate API Call to RNDS
      await new Promise(resolve => setTimeout(resolve, 2000));

      return {
        success: true,
        documentId: `RNDS-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
        fhirPayload: fhirComposition
      };
    } catch (error) {
      console.error('RNDS Sync Error:', error);
      return { success: false, error: 'Falha na comunicação com a RNDS' };
    }
  },

  /**
   * Simulates the submission of a prescription to RNDS.
   */
  syncPrescription: async (prescription: Prescription): Promise<RNDSResponse> => {
    try {
      // Simulate HL7 FHIR Mapping (MedicationRequest Resource)
      const fhirMedicationRequest = {
        resourceType: "MedicationRequest",
        status: "active",
        intent: "order",
        subject: { reference: `Patient/${prescription.patientUid}` },
        authoredOn: new Date().toISOString(),
        requester: { reference: `Practitioner/${prescription.doctorId}`, display: prescription.doctorName },
        medicationCodeableConcept: {
          text: prescription.medications.map(m => `${m.name} (${m.dosage})`).join(', ')
        }
      };

      console.log('Mapping Prescription to RNDS FHIR:', fhirMedicationRequest);

      // Simulate API Call to RNDS
      await new Promise(resolve => setTimeout(resolve, 1500));

      return {
        success: true,
        documentId: `RNDS-RX-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
        fhirPayload: fhirMedicationRequest
      };
    } catch (error) {
      console.error('RNDS Prescription Sync Error:', error);
      return { success: false, error: 'Falha ao sincronizar receita com RNDS' };
    }
  }
};
