package vn.edu.hust.bluemoon.billing.dto;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import java.io.IOException;
import java.math.BigDecimal;

public class PaymentAmountDeserializer extends JsonDeserializer<BigDecimal> {
    @Override
    public BigDecimal deserialize(JsonParser parser, DeserializationContext context) throws IOException {
        if (!parser.hasToken(JsonToken.VALUE_STRING) && !parser.hasToken(JsonToken.VALUE_NUMBER_INT)) {
            return context.reportInputMismatch(BigDecimal.class, "Số tiền phải là VNĐ nguyên dương.");
        }
        String input = parser.getText();
        if (!input.matches("[0-9]{1,18}")) {
            return context.reportInputMismatch(BigDecimal.class, "Số tiền cần từ 1 đến 18 chữ số.");
        }
        return new BigDecimal(input);
    }
}
