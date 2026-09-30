export type AdmissionType = "Always Free" | "Pay What You Wish";

export type Museum = {
  id: string;
  slug: string;
  name: string;
  borough: string;
  neighborhood: string;
  admissionType: AdmissionType;
  whoQualifies: string;
  admissionNote: string;
  category: string;
  website: string;
  address: string;
  lat: number;
  lng: number;
  subwayLines: string[];
  hours: string;
  description: string;
  photoUrl: string;
  photoCredit: string;
  featured: boolean;
  lastVerified: string;
};
