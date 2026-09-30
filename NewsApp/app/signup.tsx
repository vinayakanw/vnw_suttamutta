import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Alert,
  ImageBackground,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "../context/ThemeContext";
import { BASE_API_URL, apiFetch } from "../constants/api";

export default function SignupScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [state, setState] = useState<string>("Karnataka");
  const [district, setDistrict] = useState<string>("Bengaluru");
  const [loading, setLoading] = useState(false);

  const [validation, setValidation] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    specialChar: false,
  });

  const validatePassword = (password: string) => {
    setValidation({
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      specialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    });
  };

  const handleSignup = async () => {
    if (!email || !password || !confirmPassword || !name || !state || !district) {
      Alert.alert("Error", "Please fill in all fields including State and District");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters long");
      return;
    }

    try {
      setLoading(true);

      const response = await apiFetch("/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          country: "India",
          state: state.trim(),
          district: district.trim(),
          newsPreference: "local",
        }),
      });

      const data = await response.json();

      if (!data.success) {
        Alert.alert("Registration Failed", data.message || "Failed to create account in MongoDB Atlas");
        return;
      }

      // Save user session in AsyncStorage
      await AsyncStorage.setItem("loggedInUser", JSON.stringify(data.user));
      await AsyncStorage.setItem(`user_${data.user.email}`, JSON.stringify(data.user));

      Alert.alert("Welcome!", "Account created in MongoDB Atlas successfully!");

      // Navigate to details page with local district news
      router.push({
        pathname: "/details",
        params: {
          email: data.user.email,
          initialCategory: "local",
        },
      });
    } catch (error: any) {
      console.error("Error during signup:", error);
      Alert.alert("Network Error", "Could not connect to backend server. Make sure server is running on port 5001.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require("../assets/images/bg2.png")}
      style={styles.background}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={[styles.container, { backgroundColor: colors.card }]}>
          <Text style={[styles.title, { color: colors.text }]}>Register (MongoDB Atlas)</Text>

          <TextInput
            placeholder="Full Name"
            placeholderTextColor={colors.text}
            value={name}
            onChangeText={setName}
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
          />

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="Email Address"
            placeholderTextColor={colors.text}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <View style={styles.row}>
            <TextInput
              style={[
                styles.input,
                styles.halfInput,
                {
                  backgroundColor: colors.card,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="State (e.g. Karnataka)"
              placeholderTextColor={colors.text}
              value={state}
              onChangeText={setState}
            />
            <TextInput
              style={[
                styles.input,
                styles.halfInput,
                {
                  backgroundColor: colors.card,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="District (e.g. Bengaluru)"
              placeholderTextColor={colors.text}
              value={district}
              onChangeText={setDistrict}
            />
          </View>

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="Password"
            placeholderTextColor={colors.text}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              validatePassword(text);
            }}
            secureTextEntry
          />

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="Confirm Password"
            placeholderTextColor={colors.text}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
          />

          <View style={styles.validationContainer}>
            {Object.entries(validation).map(([key, valid]) => (
              <Text key={key} style={{ color: valid ? colors.success : colors.secondary, fontSize: 12 }}>
                {valid ? "✔" : "✖"} {key.charAt(0).toUpperCase() + key.slice(1)}
              </Text>
            ))}
          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
              onPress={handleSignup}
              disabled={loading}
            >
              <Text style={[styles.buttonText, { color: colors.background }]}>
                {loading ? "Creating Account..." : "Sign Up to Atlas"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.secondary }]}
              onPress={() => router.push("/login")}
            >
              <Text style={[styles.buttonText, { color: colors.background }]}>Existing User? Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    resizeMode: "cover",
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 30,
  },
  container: {
    padding: 20,
    margin: 20,
    borderRadius: 12,
    opacity: 0.95,
    maxWidth: 520,
    width: "90%",
    alignSelf: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  halfInput: {
    width: "48%",
  },
  validationContainer: {
    marginVertical: 10,
    width: "100%",
    alignItems: "flex-start",
  },
  buttonContainer: {
    marginTop: 15,
    gap: 12,
  },
  button: {
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "bold",
  },
});
