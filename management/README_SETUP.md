THASSOS TREASURE MANAGEMENT — CONFIGURARE SECURIZATĂ
====================================================
1. Creează un proiect Supabase NOU, dedicat Thassos Treasure Guesthouse.
   Nu reutiliza proiectul Supabase al altei afaceri.

2. În Supabase > SQL Editor > New query, rulează integral fișierul:
   database/01_treasure_management.sql
   Acesta instalează cele două tabele de rezervări/ocupare, tabelul de administratori,
   politicile RLS și excluderea automată a suprapunerilor de camere.
   Nu rula SQL pe un proiect existent fără să verifici că este cel dedicat.

3. În Supabase > Authentication > Users, creează manual un utilizator de management:
   - email-ul va fi username-ul folosit la login;
   - setează o parolă puternică, unică;
   - verifică dacă utilizatorul este confirmat și poate intra.
   Copiază USER ID (UUID), NU parola.
   În Authentication > Providers > Email dezactivează înscrierea liberă
   (Allow new users to sign up), dacă nu ai nevoie de self-signup.

4. În SQL Editor, acordă drept de management EXCLUSIV utilizatorului creat:

   insert into public.treasure_admins(user_id)
   values ('INLOCUIESTE_CU_AUTH_USER_UUID');

   Nu lăsa exemplul de mai sus cu ID fictiv. Un utilizator care nu se află în
   treasure_admins nu vede și nu poate scrie rezervări, chiar dacă se autentifică.

5. În Supabase > Project Settings / API, copiezi Project URL și cheia PUBLICĂ
   „publishable” sau anon (NU service_role/secret). Deschizi:
       management/config.js
   și completezi cele două câmpuri existente.
   Cheia publică poate fi prezentă în sursa paginii deoarece politicile RLS
   controlează accesul; cheia secretă/service_role NU trebuie publicată NICIODATĂ.

6. Pornești site-ul LOCAL pentru verificare. Din folderul principal:
       python -m http.server 8000
   apoi în browser:
       http://localhost:8000/management/
   Verifici login -> dashboard -> New reservation / PDF -> istoric.
   Pentru previzualizare FĂRĂ bază de date:
       http://localhost:8000/management/?demo=1
   Demo conține numai nume și rezervări fictive; salvarea este dezactivată.

7. TESTE OBLIGATORII înainte să introduci rezervări reale:
   A. Creează status „Awaiting payment” pentru Camera 1, 09-22 august 2027.
      ÎN CALENDAR nu trebuie să apară blocarea camerei.
   B. Editează în „Deposit received” cu suma și data reale ale plății.
      Acum nopțile 09-21 august TREBUIE ocupate.
   C. Creează o rezervare plătită pentru Camera 1, 22-29 august.
      TREBUIE să se salveze, pentru că noaptea de 22 este liberă.
   D. Încearcă Camera 1, 21-25 august cu plată primită.
      TREBUIE să primești eroare de conflict; baza de date o respinge.
   E. Anulează rezervarea și verifică eliberarea nopților.
   F. Testează și cele patru modalități: All, Ground, Upper, Custom.
   G. Încearcă login cu un utilizator Supabase care NU este autorizat;
      accesul la rezervări trebuie refuzat.
   H. Testează generarea/copierea textului și exportul PDF pe mobil.

8. Doar DUPĂ testarea pe local, adaugi directoarele management/ și database/
   în repository-ul existent. Publicarea automată GitHub Pages va crea:
       https://treasureguesthouse.thassos.forum/management/
   Nu este nevoie să modifici CNAME, index.html sau imaginile.

REGULI DE BUSINESS
------------------
- Check-in este INCLUS, check-out este EXCLUS din intervalul ocupat.
  Ex: [2027-08-09, 2027-08-22) înseamnă 13 nopți (09–21 aug.).
  Rezervarea [2027-08-22, 2027-08-29) este compatibilă cu prima.
- Un avans efectiv primit CONFIRMĂ rezervarea și îi alocă camerele.
- Doar documentele „Awaiting payment” nu ocupă camere.
- Importurile vechi „Previously paid” necesită verificarea manuală a plății.
- Disponibilitatea este calculată pentru toate camerele și toate nopțile.
- Calendarul afișează sezonul 1 mai – 30 octombrie, în 11 zile pe mobil și
  15 zile pe desktop; navigarea se face cu săgeți sau swipe.
- Poți consulta și sezoane mai vechi; rezervările nu sunt șterse automat la
  schimbarea anului.
- Managerul nu sincronizează alte platforme (conform cerinței).

PRIVACY ȘI LIMITĂRI
------------------
- Nu publica liste de clienți și nu insera date personale reale în demo.
- PDF-urile sunt generate în browser, nu sunt arhivate automat în Supabase.
  Trebuie salvate separat de persoana responsabilă.
- Nu există trimitere automată de email/WhatsApp și nici încasare online.
- Nu există încă jurnal detaliat de audit sau automatizare de backup extern;
  stabilește o politică de backup din Supabase înainte de utilizarea operațională.
- Nu este o sincronizare a formularului PUBLIC de pe homepage; cererile de acolo
  rămân pe fluxul lor actual și trebuie introduse/confirmate în management.
- Accesul la pagina statică în sine nu este secret, însă datele sunt protejate
  de Supabase Auth și RLS, condiționat de configurarea corectă a proiectului.
