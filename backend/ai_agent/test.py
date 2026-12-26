import streamlit as st
from google import genai

API_KEY = ""  # put your own key here; never share it

# Create client once
if "client" not in st.session_state:
    st.session_state.client = genai.Client(api_key=API_KEY)

# Create chat once
if "chat" not in st.session_state:
    st.session_state.chat = st.session_state.client.chats.create(
        model="gemini-2.5-flash"
    )

st.title("Gemini Chat")

prompt = st.chat_input("Ask something...")

if prompt:
    with st.chat_message("user"):
        st.write(prompt)

    try:
        response = st.session_state.chat.send_message(prompt)

        with st.chat_message("assistant"):
            st.write(response.text)

    except Exception as e:
        st.error(f"Error: {e}")