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

export default function LoginScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    try {
      setLoading(true);

      const response = await apiFetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        Alert.alert("Login Failed", data.message || "Invalid credentials");
        return;
      }

      // Store authenticated user in AsyncStorage
      await AsyncStorage.setItem("loggedInUser", JSON.stringify(data.user));
      await AsyncStorage.setItem(`user_${data.user.email}`, JSON.stringify(data.user));

      // Navigate to details with the user's location & preference
      router.push({
        pathname: "/details",
        params: {
          email: data.user.email,
          initialCategory: data.user.newsPreference || "local",
        },
      });
    } catch (error: any) {
      console.error("Error during login:", error);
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
          <Text style={[styles.title, { color: colors.text }]}>Login (MongoDB Atlas)</Text>
          <View style={styles.form}>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.card,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="Email"
              placeholderTextColor={colors.text}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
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
              placeholder="Password"
              placeholderTextColor={colors.text}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
              onPress={handleLogin}
              disabled={loading}
            >
              <Text style={[styles.buttonText, { color: colors.background }]}>
                {loading ? "Authenticating..." : "Login"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.secondary }]}
              onPress={() => router.push("/signup")}
            >
              <Text style={[styles.buttonText, { color: colors.background }]}>New User? Sign Up</Text>
            </TouchableOpacity>
          </View>

          {/* Watermark */}
          <View style={{ marginTop: 22, alignItems: "center" }}>
            <Text style={{ fontSize: 12, color: colors.secondary, fontWeight: "500" }}>
              Developed by <Text style={{ fontWeight: "bold", color: colors.primary }}>VNW</Text>
            </Text>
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
    maxWidth: 480,
    width: "90%",
    alignSelf: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginVertical: 10,
  },
  buttonContainer: {
    marginTop: 20,
    gap: 12,
  },
  form: {
    marginBottom: 10,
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
