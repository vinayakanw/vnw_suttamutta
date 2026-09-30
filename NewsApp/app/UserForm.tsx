import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  ImageBackground,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { BASE_API_URL } from "../constants/api";

const UserForm: React.FC = () => {
  const { colors } = useTheme();
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();

  const [name, setName] = useState<string>("");
  const [country, setCountry] = useState<string>("India");
  const [state, setState] = useState<string>("Karnataka");
  const [district, setDistrict] = useState<string>("Bengaluru");
  const [newsPreference, setNewsPreference] = useState<string>("local");
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    const loadProfile = async () => {
      if (!email) return;
      try {
        const cached = await AsyncStorage.getItem(`user_${email}`);
        if (cached) {
          const user = JSON.parse(cached);
          if (user.name) setName(user.name);
          if (user.country) setCountry(user.country);
          if (user.state) setState(user.state);
          if (user.district) setDistrict(user.district);
          if (user.newsPreference) setNewsPreference(user.newsPreference);
        }

        // Fetch latest from Atlas
        const res = await fetch(`${BASE_API_URL}/user/profile/${email}`);
        const data = await res.json();
        if (data.success && data.user) {
          if (data.user.name) setName(data.user.name);
          if (data.user.country) setCountry(data.user.country);
          if (data.user.state) setState(data.user.state);
          if (data.user.district) setDistrict(data.user.district);
          if (data.user.newsPreference) setNewsPreference(data.user.newsPreference);
        }
      } catch (err) {
        console.log("Error loading profile:", err);
      }
    };

    loadProfile();
  }, [email]);

  const handleSubmit = async () => {
    if (!state || !district) {
      Alert.alert("Error", "Please enter both State and District");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`${BASE_API_URL}/user/location`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          country: country.trim() || "India",
          state: state.trim(),
          district: district.trim(),
          newsPreference,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        Alert.alert("Error", data.message || "Failed to update profile");
        return;
      }

      // Update cached user in AsyncStorage
      await AsyncStorage.setItem(`user_${email}`, JSON.stringify(data.user));
      await AsyncStorage.setItem("loggedInUser", JSON.stringify(data.user));

      Alert.alert("Success", "Location & preferences saved in MongoDB Atlas!");

      router.push({
        pathname: "/details",
        params: {
          email,
          initialCategory: newsPreference,
        },
      });
    } catch (error) {
      console.error("Error saving preferences:", error);
      Alert.alert("Error", "Failed to connect to backend server");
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
          <Text style={[styles.title, { color: colors.text }]}>Location & Preferences</Text>
          <Text style={[styles.subtitle, { color: colors.secondary }]}>
            Personalize your real-time news feed down to your district
          </Text>

          <Text style={[styles.label, { color: colors.text }]}>Country:</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="Country (e.g. India)"
            placeholderTextColor={colors.text}
            value={country}
            onChangeText={setCountry}
          />

          <Text style={[styles.label, { color: colors.text }]}>State:</Text>
          <TextInput
            style={[
              styles.input,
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

          <Text style={[styles.label, { color: colors.text }]}>District / City:</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="District (e.g. Bengaluru, Mysuru, Hubballi)"
            placeholderTextColor={colors.text}
            value={district}
            onChangeText={setDistrict}
          />

          <Text style={[styles.label, { color: colors.text }]}>Default Category:</Text>
          <View style={[styles.pickerContainer, { backgroundColor: colors.card }]}>
            <Picker
              selectedValue={newsPreference}
              onValueChange={setNewsPreference}
              style={[styles.picker, { color: colors.text }]}
              dropdownIconColor={colors.text}
              itemStyle={{ color: "#000000", backgroundColor: colors.card }}
              mode="dropdown"
            >
              <Picker.Item label="📍 My District News" value="local" />
              <Picker.Item label="🏛️ State Headlines" value="state" />
              <Picker.Item label="💻 Technology (India)" value="technology" />
              <Picker.Item label="📈 Business & Startups" value="business" />
              <Picker.Item label="🏏 Sports" value="sports" />
              <Picker.Item label="🎬 Entertainment" value="entertainment" />
              <Picker.Item label="🌐 General News" value="general" />
            </Picker>
          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={[styles.buttonText, { color: colors.background }]}>
                {loading ? "Saving to Atlas..." : "Save to MongoDB Atlas"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </ImageBackground>
  );
};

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
    padding: 22,
    margin: 20,
    borderRadius: 12,
    opacity: 0.95,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 6,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    marginBottom: 20,
    textAlign: "center",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  pickerContainer: {
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 15,
    borderColor: "#E0E0E0",
  },
  picker: {
    height: 50,
  },
  buttonContainer: {
    marginTop: 15,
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

export default UserForm;
