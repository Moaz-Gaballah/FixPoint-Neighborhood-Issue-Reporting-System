# syntax=docker/dockerfile:1

FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

COPY src src
RUN ./mvnw package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN addgroup -S fixpoint && adduser -S fixpoint -G fixpoint \
    && mkdir -p /app/uploads/reports \
    && chown -R fixpoint:fixpoint /app

COPY --from=build /app/target/*.jar app.jar
USER fixpoint

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
