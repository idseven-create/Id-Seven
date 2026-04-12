import { db, collection, doc, setDoc, OperationType, handleFirestoreError } from './firebase';
import { SPECIALTIES, DOCTORS, CLINICS } from './constants';

export async function seedDatabase() {
  try {
    console.log('Seeding specialties...');
    for (const specialty of SPECIALTIES) {
      const specialtyRef = doc(db, 'specialties', specialty.id);
      await setDoc(specialtyRef, {
        name: specialty.name,
        icon: specialty.icon,
        description: specialty.description
      });
    }

    console.log('Seeding clinics...');
    for (const clinic of CLINICS) {
      const clinicRef = doc(db, 'clinics', clinic.id);
      await setDoc(clinicRef, {
        name: clinic.name,
        address: clinic.address,
        city: clinic.city,
        state: clinic.state,
        coordinates: clinic.coordinates,
        phone: clinic.phone,
        imageUrl: clinic.imageUrl
      });
    }

    console.log('Seeding doctors...');
    for (const doctor of DOCTORS) {
      const doctorRef = doc(db, 'doctors', doctor.id);
      await setDoc(doctorRef, {
        name: doctor.name,
        specialtyId: doctor.specialtyId,
        specialtyName: doctor.specialtyName,
        clinicIds: doctor.clinicIds || [],
        clinicNames: doctor.clinicNames || [],
        location: doctor.location,
        coordinates: doctor.coordinates,
        rating: doctor.rating,
        reviewCount: doctor.reviewCount,
        price: doctor.price,
        imageUrl: doctor.imageUrl,
        bio: doctor.bio,
        education: doctor.education || [],
        experience: doctor.experience || [],
        languages: doctor.languages || [],
        services: doctor.services,
        availability: doctor.availability
      });
    }
    console.log('Database seeded successfully!');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}
