@echo off
setlocal
set DIR=%~dp0
set WRAPPER_JAR=%DIR%gradle\wrapper\gradle-wrapper.jar
if not exist "%WRAPPER_JAR%" (
  where gradle >nul 2>nul
  if errorlevel 1 (
    echo Gradle Wrapper JAR belum tersedia. Jalankan workflow GitHub Actions atau pasang Gradle lalu jalankan gradle wrapper --gradle-version 8.13.
    exit /b 1
  )
  pushd "%DIR%"
  gradle wrapper --gradle-version 8.13 --distribution-type bin
  popd
)
java %JAVA_OPTS% %GRADLE_OPTS% -Dorg.gradle.appname=gradlew -classpath "%WRAPPER_JAR%" org.gradle.wrapper.GradleWrapperMain %*
endlocal
