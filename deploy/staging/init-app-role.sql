\getenv app_password SHIVIR_APP_DB_PASSWORD
CREATE ROLE shivir_app LOGIN PASSWORD :'app_password';
ALTER DATABASE shivir OWNER TO shivir_app;
