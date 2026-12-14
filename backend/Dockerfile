FROM eclipse-temurin:25-jdk AS build
WORKDIR /build
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -q -B dependency:go-offline
COPY src src
RUN ./mvnw -q -B package -DskipTests \
    && java -Djarmode=tools -jar target/backend-0.0.1-SNAPSHOT.jar extract --destination app --application-filename app.jar

FROM eclipse-temurin:25-jre
RUN apt-get update && apt-get install -y --no-install-recommends lame && rm -rf /var/lib/apt/lists/*
RUN useradd --system --create-home soltura
WORKDIR /app
COPY --from=build --chown=soltura /build/app ./
RUN chown soltura /app
USER soltura
ENV JAVA_TOOL_OPTIONS="-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx230m -XX:MaxMetaspaceSize=160m -Xss512k"
RUN DB_URL=jdbc:postgresql://localhost/none DB_USERNAME=none DB_PASSWORD=none JWT_SECRET=dHJhaW5pbmc= \
    java -XX:AOTCacheOutput=app.aot \
    -Dspring.context.exit=onRefresh \
    -Dspring.flyway.enabled=false \
    -Dspring.jpa.hibernate.ddl-auto=none \
    -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
    -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
    -jar app.jar
CMD ["java", "-XX:AOTCache=app.aot", "-jar", "app.jar"]
