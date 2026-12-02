FROM eclipse-temurin:21-jdk-jammy

WORKDIR /app

COPY src ./src
COPY lib ./lib

RUN mkdir -p out && javac -cp "lib/postgresql-42.7.15.jar" -d out $(find src -name "*.java")

EXPOSE 8080

CMD ["java", "-cp", "out:lib/postgresql-42.7.15.jar", "Main"]