# FixPoint-Neighborhood-Issue-Reporting-System
A system designed to solve neighborhood problems by a reporting system lets residents report neighborhood problems

## Frontend Setup (Angular 22.2)
1. **Prerequisites:** Install Node.js LTS and run `npm install -g @angular/cli@22.2`.
2. **Install:** Run `cd frontend && npm ci`.
3. **Start:** Run `ng serve -o`.
## Backend Setup (Spring Boot 4.1)
1. **Prerequisites:** Install JDK 27, PostgreSQL 18, and Maven (or use the included `./mvnw` wrapper).
2. **Create the database:** Run `psql -U postgres` and then:
```sql
   CREATE USER admin WITH PASSWORD 'your_password';
   CREATE DATABASE "fix-point-db" OWNER admin;
```
3. **Configure:** Edit `backend/src/main/resources/application.properties`:
```properties
   spring.datasource.url=jdbc:postgresql://localhost:5432/fix-point-db
   spring.datasource.username=admin
   spring.datasource.password=your_password
```
4. **Install:** Run `cd backend && ./mvnw clean install -DskipTests`.
5. **Start:** Run `./mvnw spring-boot:run`.
6. **Verify:** The API runs on `http://localhost:8080` and the API docs are at `http://localhost:8080/swagger-ui.html`.
7. **Health:** You can open the browser check the health from 'http://localhost:8080/api/health' and you will see 'FixPoint is working ya regala:)'.
